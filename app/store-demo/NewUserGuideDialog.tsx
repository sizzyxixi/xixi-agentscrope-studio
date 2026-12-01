"use client";

import Image from 'next/image';
import {Modal} from '@heroui/react';
import s from './new-user-guide-dialog.module.css';

export function NewUserGuideDialog({onConfirm}:{onConfirm:(opened:boolean)=>void}) {
  return <Modal.Backdrop isOpen isDismissable={false} isKeyboardDismissDisabled className={s.backdrop}>
    <Modal.Container placement="center" className={s.container}>
      <Modal.Dialog aria-label="欢迎来到 MoonClaw" className={s.dialog}>
        <Image className={s.giftArtwork} src="/store/welcome-gift-mastergo.png" alt="" width={752} height={618} priority unoptimized aria-hidden="true"/>
        <div className={s.sheet}>
          <div className={s.watermarks} aria-hidden="true"><span>MOONCLAW</span><span>MOONCLAW</span></div>
          <header className={s.intro}><Modal.Heading><span>欢迎来到</span><strong>MoonClaw</strong></Modal.Heading></header>
          <section className={s.reward} aria-label="送你1000积分"><p>送你</p><div><strong>1,000</strong><span>积分</span></div></section>
          <p className={s.slogan}>从开店准备到日常经营，让 AI 帮你做跨境生意</p>
          <div className={s.options}>
            <button type="button" className={s.option} onClick={()=>onConfirm(false)}><strong>我还没有开店</strong><span>了解市场，梳理开店准备</span></button>
            <button type="button" className={s.option} onClick={()=>onConfirm(true)}><strong>我有店铺</strong><span>寻找潜力商品，优化店铺经营</span></button>
          </div>
        </div>
      </Modal.Dialog>
    </Modal.Container>
  </Modal.Backdrop>;
}
