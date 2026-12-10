import test from 'node:test';
import assert from 'node:assert/strict';
import { uploadConversationAttachment, MAX_MESSAGE_ATTACHMENTS } from '../app/file-api.ts';

test('feedback uses conversation upload authentication, session, file and abort handling', async () => {
  const originalFetch = globalThis.fetch;
  const file = new File(['screenshot'], '问题.png', {type:'image/png'});
  const controller = new AbortController();
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/files/upload');
    assert.equal(options.headers.get('authorization'), 'Bearer test-token');
    assert.equal(options.body.get('session_id'), 'session-a');
    assert.equal(options.body.get('file').name, file.name);
    assert.equal(options.signal, controller.signal);
    return Response.json({file:{id:'uploaded-id',name:file.name}});
  };
  try {
    assert.equal(MAX_MESSAGE_ATTACHMENTS,20);
    const result = await uploadConversationAttachment('test-token','session-a',file,controller.signal);
    assert.equal(result.file.id,'uploaded-id');
  } finally { globalThis.fetch = originalFetch; }
});

test('same server format and size validation errors prevent attachment success', async () => {
  const originalFetch = globalThis.fetch;
  try {
    for (const detail of ['不支持此文件类型。','文件超出大小限制。']) {
      globalThis.fetch = async () => Response.json({detail},{status:400});
      await assert.rejects(uploadConversationAttachment('test','a',new File(['x'],'test.unknown')), error=>error.message===detail);
    }
  } finally { globalThis.fetch=originalFetch; }
});
