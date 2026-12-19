const cedar=require('@cedar-policy/cedar-wasm/nodejs')
const {flow,assess,validate}=require('./engine')
const policy=require('fs').readFileSync(__dirname+'/review.cedar','utf8')
function plan(input){
  validate(input)
  const {wells,temp,closed,role,demand}=input
  const served=flow(input,closed)
  const rows=wells.map((w,i)=>{
    const r=assess(w,temp), exposed=served-flow(input,closed,i)
    const context={repeated:r.repeated,beyondMargin:r.low>0.6,exposed}
    const result=cedar.isAuthorized({principal:{type:'User',id:role},action:{type:'Action',id:'queue'},
      resource:{type:'Well',id:String(i)},context,entities:[],policies:{staticPolicies:policy}})
    if(result.type!=='success'||result.response.diagnostics.errors.length)throw Error('Cedar unavailable')
    return {...r,exposed,allowed:result.response.decision==='allow'}
  })
  const queue=rows.map((r,i)=>i).filter(i=>rows[i].allowed).sort((a,b)=>rows[b].exposed-rows[a].exposed)
  return {served,total:demand.reduce((a,b)=>a+b),rows,queue,policy,version:cedar.getCedarVersion()}
}
module.exports=plan
