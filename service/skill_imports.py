"""Read imported skill packages as data; archives are never extracted or executed."""
import base64
import io
import json
import re
import stat
import zipfile
from pathlib import PurePosixPath
from .store import utc_now

MAX_UPLOAD=5*1024*1024
MAX_EXPANDED=20*1024*1024

def safe_path(path):
    if not isinstance(path,str) or not path or '\\' in path or '\x00' in path or ':' in path or path.startswith('/') or '..' in path.split('/'):
        raise ValueError('技能包包含无效文件路径。')
    return str(PurePosixPath(path))

def parse_skill(filename,body):
    if not body or len(body)>MAX_UPLOAD: raise ValueError('技能文件不能为空，且不能超过5MB。')
    if filename.lower().endswith('.md'):
        entries={'SKILL.md':body}
    elif filename.lower().endswith('.zip'):
        try:
            entries={};total=0
            with zipfile.ZipFile(io.BytesIO(body)) as archive:
                if len(archive.infolist())>200: raise ValueError('技能包最多包含200个文件。')
                for info in archive.infolist():
                    path=safe_path(info.filename)
                    if info.is_dir() or path.startswith('__MACOSX/') or PurePosixPath(path).name=='.DS_Store':continue
                    if stat.S_ISLNK(info.external_attr>>16) or info.flag_bits&1: raise ValueError('技能包不支持符号链接或加密文件。')
                    total+=info.file_size
                    if info.file_size>MAX_UPLOAD or total>MAX_EXPANDED: raise ValueError('技能包解压后不能超过20MB，单个文件不能超过5MB。')
                    if path in entries: raise ValueError('技能包中存在重复文件。')
                    entries[path]=archive.read(info)
        except (zipfile.BadZipFile,RuntimeError,NotImplementedError,OSError) as error:
            raise ValueError('无法读取ZIP技能包，请检查文件是否完整。') from error
        roots=[path for path in entries if PurePosixPath(path).name.lower()=='skill.md']
        if len(roots)!=1: raise ValueError('ZIP包需包含唯一的SKILL.md文件。')
        root=PurePosixPath(roots[0]).parent
        if any(root!=PurePosixPath('.') and root not in PurePosixPath(path).parents for path in entries): raise ValueError('技能包文件需位于SKILL.md所在目录内。')
        entries={str(PurePosixPath(path).relative_to(root)):data for path,data in entries.items()}
        main=next(path for path in entries if PurePosixPath(path).name.lower()=='skill.md')
        entries['SKILL.md']=entries.pop(main)
    else: raise ValueError('仅支持导入.md文件或.zip技能包。')
    try: content=entries['SKILL.md'].decode('utf-8-sig').strip()
    except UnicodeDecodeError as error: raise ValueError('技能说明需使用UTF-8编码。') from error
    if not content or len(content)>24000: raise ValueError('技能说明不能为空，且不能超过24000个字符。')
    front=re.search(r'^---\s*\n(.*?)\n---',content,re.S)
    declared=re.search(r'^name:\s*[\'\"]?([^\n\'\"]+)',front.group(1),re.M) if front else None
    heading=re.search(r'^#\s+(.+)',content,re.M)
    name=(declared.group(1).strip() if declared else heading.group(1).strip() if heading else re.sub(r'\.(md|zip)$','',filename,flags=re.I))[:100]
    return name,content,entries

class SkillImports:
    def __init__(self,cap):
        self.cap,self.store=cap,cap.store
        with self.store._lock:
            self.store._conn.execute('CREATE TABLE IF NOT EXISTS skill_import_files(resource_id TEXT NOT NULL,user_id TEXT NOT NULL,path TEXT NOT NULL,body BLOB NOT NULL,PRIMARY KEY(resource_id,path))')
            self.store._conn.commit()

    def import_file(self,user_id,agent_id,filename,encoded,session_id=None):
        if not isinstance(encoded,str) or len(encoded)>MAX_UPLOAD*4//3+8: raise ValueError('技能文件不能超过5MB。')
        try: body=base64.b64decode(encoded,validate=True)
        except (ValueError,TypeError) as error: raise ValueError('技能文件内容无效。') from error
        agent=self.cap.agent(user_id,agent_id)
        if not agent['enabled']: raise ValueError('智能体已停用。')
        name,content,files=parse_skill(str(filename),body)
        scope=None
        if session_id:
            with self.store._lock:
                owner=self.store._conn.execute('SELECT user_id FROM sessions WHERE id=?',(session_id,)).fetchone()
            # Device-only draft sessions are not execution scopes yet.
            if owner and owner['user_id']!=user_id: raise ValueError('无权向此会话导入技能。')
            if owner:
                scope=self.cap.session_config(user_id,session_id)
                if scope and scope.get('agent_id','main')!=agent_id: raise ValueError('会话对应的智能体已变化，请重试。')
        skill=self.cap.save(user_id,{'kind':'skill','name':name,'content':content,'enabled':True})
        config={**skill['config'],'origin':'user','_agent_id':agent_id,'imported':True,'filename':str(filename)[:200],'files':list(files)}
        with self.store._lock:
            try:
                self.store._conn.execute('UPDATE console_resources SET config_json=? WHERE id=? AND user_id=?',(json.dumps(config),skill['id'],user_id))
                for path,data in files.items():self.store._conn.execute('INSERT INTO skill_import_files VALUES (?,?,?,?)',(skill['id'],user_id,path,data))
                if not agent.get('builtin'):
                    agent_config={**agent['config'],'skill_ids':list(dict.fromkeys([*agent['config'].get('skill_ids',[]),skill['id']]))}
                    self.store._conn.execute('UPDATE console_resources SET config_json=?,updated_at=? WHERE id=? AND user_id=?',(json.dumps(agent_config),utc_now(),agent_id,user_id))
                if scope:
                    snapshot={**scope.get('agent_config',{})};snapshot['skill_ids']=list(dict.fromkeys([*snapshot.get('skill_ids',[]),skill['id']]))
                    self.store._conn.execute('UPDATE execution_scopes SET config_json=? WHERE session_id=? AND user_id=?',(json.dumps({**scope,'agent_config':snapshot}),session_id,user_id))
                self.store._conn.commit()
            except Exception:
                self.store._conn.rollback()
                self.store._conn.execute('DELETE FROM console_resources WHERE id=? AND user_id=?',(skill['id'],user_id));self.store._conn.commit()
                raise
        return self.cap.get(user_id,skill['id'])

    def files(self,user_id,resource_id):
        with self.store._lock:return [row['path'] for row in self.store._conn.execute('SELECT path FROM skill_import_files WHERE user_id=? AND resource_id=? ORDER BY path',(user_id,resource_id)).fetchall()]

    def read(self,user_id,resource_id,path):
        path=safe_path(path)
        with self.store._lock:row=self.store._conn.execute('SELECT body FROM skill_import_files WHERE resource_id=? AND user_id=? AND path=?',(resource_id,user_id,path)).fetchone()
        if not row: raise ValueError('技能包文件不存在。')
        try:return bytes(row['body']).decode('utf-8-sig')
        except UnicodeDecodeError as error:raise ValueError('此文件为二进制内容，无法按文本读取。') from error
