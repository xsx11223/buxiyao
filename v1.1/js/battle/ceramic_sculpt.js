// 本地网格工坊。按活动部件烘焙顶点色，整组饰片共用一个带法线的几何体。
import * as T from 'three';
export const pi=Math.PI,tau=pi*2,V=T.Vector3;
export function group(parent,name,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);g.name=name;parent?.add(g);return g;
}
export function contour(profile,n=48,flute=null){
  const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n);
  const {position:p,uv}=g.attributes;
  const lo=Math.min(...profile.map(a=>a[1])),hi=Math.max(...profile.map(a=>a[1]));
  for(let i=0;i<p.count;i++){
    const v=(p.getY(i)-lo)/Math.max(.001,hi-lo),u=uv.getX(i);uv.setY(i,v);
    if(flute){const k=flute(u*tau,v);p.setXYZ(i,p.getX(i)*k,p.getY(i),p.getZ(i)*k);}
  }
  if(flute)g.computeVertexNormals();
  return g;
}
// 变截面弯曲的羽片、角、獠牙、笋叶。每个结点给出中心与两个半径。
export function point(rows,n=10,facets=false){
  const pos=[],ind=[],u=[],a=new V(),s=new V(),v=new V();
  const along=(i,j)=>a.set(...rows[j]).sub(v.set(...rows[i])).normalize();
  const ref=Math.abs(along(0,rows.length-1).z)>.88?new V(0,1,0):new V(0,0,1);
  for(let i=0;i<rows.length;i++){
    const [x,y,z,rx,rz=rx]=rows[i];
    along(Math.max(i-1,0),Math.min(i+1,rows.length-1));
    s.crossVectors(a,ref).normalize();if(s.lengthSq()<.01)s.set(1,0,0);
    v.crossVectors(a,s).normalize();
    for(let j=0;j<n;j++){
      const k=tau*j/n,l=i*n+j,m=i*n+(j+1)%n;
      const b=Math.cos(k)*rx,c=Math.sin(k)*rz;
      pos.push(x+s.x*b+v.x*c,y+s.y*b+v.y*c,z+s.z*b+v.z*c);
      u.push(j/n,i/(rows.length-1));
      if(i)ind.push(l-n,m-n,m,l-n,m,l);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ind);g.computeVertexNormals();
  if(facets){const f=g.toNonIndexed();f.computeVertexNormals();g.dispose();return f;}
  return g;
}
export function pipe(pts,r,n=24,s=6){
  return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new V(...p))),n,r,s,false);
}
export function atelier(field=false){
  const batches=new Map(),color=new T.Color(),light=new T.Color(),tmp=new T.Object3D();
  const fixed=new Set(['瓣','扣','brick','甲片','笠','蛙眼','冠','烟道','炉心','额珠','盔沿']);
  function add(parent,g,palette,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
    tmp.position.set(x,y,z);tmp.scale.set(sx,sy,sz);tmp.rotation.set(rx,ry,rz);tmp.updateMatrix();
    g.computeBoundingBox();const min=g.boundingBox.min.y,h=g.boundingBox.max.y-min||1;
    const v=g.attributes.position,tones=(Array.isArray(palette)?palette:[palette,palette]).map(c=>new T.Color(c));
    while(fixed.has(parent.name)){
      parent.updateMatrix();tmp.matrix.premultiply(parent.matrix);parent=parent.parent;
    }
    const list=batches.get(parent)||{pos:[],normal:[],colors:[],idx:[]};
    batches.set(parent,list);
    const off=list.pos.length/3;
    for(let i=0;i<v.count;i++){
      const t=(v.getY(i)-min)/h,q=Math.min(tones.length-1.00001,Math.max(0,t*(tones.length-1))),k=Math.floor(q);
      color.copy(tones[k]).lerp(tones[k+1],q-k);
      const mix=.84+.16*t;
      light.copy(color).multiplyScalar(mix);
      list.colors.push(light.r,light.g,light.b);
    }
    g.applyMatrix4(tmp.matrix);
    const ns=g.attributes.normal.array,ps=v.array;
    for(let i=0;i<ps.length;i++){list.pos.push(ps[i]);list.normal.push(ns[i]);}
    const I=g.index;for(let i=0;i<(I?I.count:v.count);i++)list.idx.push(off+(I?I.array[i]:i));
    g.dispose();
  }
  // 小于一枚眼珠的装饰在战场只占数个像素，减段时保留大轮廓和关节。
  const oval=(g,c,x,y,z,w,h,d,rz=0,rx=0,ry=0)=>{
    const r=Math.max(w,h,d),n=!field?16:r<.052?8:r<.145?10:14;
    add(g,new T.SphereGeometry(1,n,Math.round(n*.67)),c,x,y,z,w,h,d,rx,ry,rz);
  };
  const gem=(g,c,x,y,z,w,h,d,rz=0,rx=0)=>add(g,new T.DodecahedronGeometry(1,0),c,x,y,z,w,h,d,rx,0,rz);
  const rim=(g,c,x,y,z,r,w,rx=pi/2,ry=0)=>add(g,new T.TorusGeometry(r,w,field?5:6,field?(r<.12?16:24):32),c,x,y,z,1,1,1,rx,ry);
  const spine=(g,c,arr,n=9,facets=false)=>add(g,point(arr,n,facets),c);
  const line=(g,c,arr,w)=>add(g,pipe(arr,w,field?Math.max(6,arr.length*2):Math.max(8,arr.length*3),field?4:5),c);
  function bake(){
    for(const [parent,a] of batches){
      const b=new T.BufferGeometry();
      for(const [k,d]of [['position','pos'],['normal','normal'],['color','colors']])b.setAttribute(k,new T.Float32BufferAttribute(a[d],3));
      b.setIndex(a.idx);b.computeBoundingSphere();
      const m=new T.Mesh(b,paint);m.name='釉面';parent.add(m);m.castShadow=m.receiveShadow=true;
    }
    batches.clear();
  }
  return {add,oval,gem,rim,spine,line,bake};
}
const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.12,side:T.DoubleSide});
