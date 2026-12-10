import { redirect } from "next/navigation";

/** 独立页入口改为工作台侧边栏会话，避免两套布局 */
export default function ExpertTrainingDemoPage() {
  redirect("/?demo=expert-training");
}
