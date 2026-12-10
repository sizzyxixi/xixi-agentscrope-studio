export type ConnectorOption={id:string;name:string;description:string;mark:string;color:string;resourceId?:string;provider?:string};
export const connectorCatalog:ConnectorOption[]=[
 {id:'tiktok-business',name:'TikTok for Business',description:'读取 TikTok 广告数据，分析广告系列、投放表现与转化效果。',mark:'♪',color:'#111111'},
 {id:'lingxing',name:'领星 ERP',description:'查询和处理店铺订单、库存、财务、广告及采购数据。',mark:'A',color:'#2458af'},
 {id:'seller-sprite',name:'卖家精灵',description:'分析 Amazon 商品、ASIN、关键词和竞争情况。',mark:'S',color:'#ff8a4c'},
 {id:'saihu',name:'赛狐 ERP',description:'查询店铺、订单、在线产品、库存、利润和广告数据。',mark:'🦊',color:'#ed7b21'},
 {id:'sif',name:'SIF',description:'分析亚马逊竞品的流量词与广告词，查看自然与广告关联流量。',mark:'≡',color:'#00ac70'},
 {id:'sorttime',name:'Sorttime',description:'分析亚马逊类目销量、品牌分布和市场竞争，查询商品与店铺。',mark:'✓',color:'#4d90a4'},
 {id:'dianleida',name:'店雷达',description:'查询 1688 商品、热销榜、类目和价格趋势，支持图片找货源。',mark:'◉',color:'#00ba50'},
 {id:'fastmoss',name:'FastMoss',description:'分析 TikTok Shop 商品、店铺、达人、短视频和直播销售数据。',mark:'F',color:'#ff145c'},
 {id:'xiyou',name:'西柚找词',description:'分析亚马逊商品关键词与流量结构，查询搜索量、排名和竞争。',mark:'✿',color:'#ff6714'},
 {id:'tongtu',name:'通途 ERP',description:'管理多平台商品发布、订单流转与发货，同步采购与仓储库存。',mark:'T',color:'#00a7e7'},
 {id:'mabang',name:'马帮 ERP',description:'汇总多平台订单与库存，跟进采购、发货和仓储进度。',mark:'m',color:'#dc292f'},
 {id:'jijia',name:'积加 ERP',description:'查询当前账号有权限访问的店铺、平台资料和经营数据。',mark:'G⁺',color:'#2e8df3'},
 {id:'toptou',name:'钛动 TopTou',description:'在 Meta 授权范围内查询广告账户、资产和投放效果。',mark:'钛',color:'#3c485b'},
];
export type SavedConnector={id:string;name:string;content:string;enabled?:boolean;config:{description?:string;provider?:string}};
export function connectorOptions(saved:SavedConnector[]):ConnectorOption[]{
 const remaining=[...saved];
 const options=connectorCatalog.map(template=>{const index=remaining.findIndex(item=>item.name.trim().toLocaleLowerCase()===template.name.toLocaleLowerCase());if(index<0)return template;const item=remaining.splice(index,1)[0];return {...template,resourceId:item.id,provider:item.config.provider,description:item.config.description||template.description};});
 return [...options,...remaining.map(item=>({id:`saved:${item.id}`,resourceId:item.id,name:item.name,description:item.config.description||item.content||'使用已保存的连接方式接入工具。',mark:item.name.slice(0,1),color:'#747789',provider:item.config.provider}))];
}
