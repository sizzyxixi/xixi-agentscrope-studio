"use client";
import {FormDialog} from '@/components/hero-ui/form-dialog';
import {AgentTaskEntry} from './AgentTaskEntry';
import type {GuideProfile} from '../lib/new-user-guide';
import s from './guide-experiences.module.css';
export function GuideProfileEditor({profile,accountId,onClose,onSave}:{profile:GuideProfile;accountId:string;onClose:()=>void;onSave:(profile:GuideProfile)=>void}){
 return <FormDialog title="调整经营画像" wide className={s.profileDialog} onClose={onClose}><div className={s.profileBody}><AgentTaskEntry accountId={accountId} editingProfile={profile} onProfileSave={onSave} onStart={()=>{}}/></div></FormDialog>;
}
