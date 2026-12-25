// 瓷器库沿用守窑里的可转动模型。图片同时承担尚未载入和设备不支持 WebGL 时的展示。
function tabletop(){
  let viewer,wrap,token=0
  function clear(){
    token++
    viewer?.dispose();viewer=null;wrap=null
  }
  async function show(parent,piece){
    const id=++token
    if(!BXY.homeWare){
      window.addEventListener('bxy-battle-ready',()=>{if(token===id&&parent.isConnected)show(parent,piece)},{once:true})
      return
    }
    if(!wrap){
      wrap=document.createElement('div');wrap.className='potTurn';wrap.tabIndex=0
      let drag
      wrap.onpointerdown=e=>{wrap.setPointerCapture(e.pointerId);drag=[e.pointerId,e.clientX,e.timeStamp];viewer?.grab()}
      wrap.onpointermove=e=>{
        if(drag?.[0]!==e.pointerId)return
        viewer?.turn(e.clientX-drag[1],e.timeStamp-drag[2]);drag[1]=e.clientX;drag[2]=e.timeStamp
      }
      wrap.onlostpointercapture=()=>{drag=null;viewer?.release()}
      wrap.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight'].includes(e.key))return
        e.preventDefault();viewer?.turn(e.key==='ArrowLeft'?-48:48,500);viewer?.release()
      }
    }
    const node=wrap
    node.setAttribute('aria-label',BXY.Porcelain.displayName(piece)+'，拖动旋转')
    parent.prepend(node)
    node.classList.remove('ready')
    try{
      if(!viewer)viewer=BXY.homeWare(node,BXY.UI.reduced)
      const complete=await viewer.show(piece,{onTable:['xianglu','denglongzun','zhihu','jiangjunguan'].includes(piece.kind)})
      if(id===token&&node.isConnected&&complete)node.classList.add('ready')
    }catch{if(id===token)clear()}
  }
  return {clear,show}
}
