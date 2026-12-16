// Batch-only, explicitly reviewed source regions. Normal Admin uploads retain
// their conservative automatic detector. Changes are limited to the symbol.
export function softenLogoRepair(input, repaired, region, alpha, resizeTemplate) {
 const {x,y,size}=region,t=resizeTemplate(alpha,size),pad=14;
 for(let row=-pad;row<size+pad;row++)for(let col=-pad;col<size+pad;col++){
  let distance=100;
  for(let dy=-pad;dy<=pad;dy++)for(let dx=-pad;dx<=pad;dx++){
   const ax=col+dx,ay=row+dy;
   if(ax<0||ay<0||ax>=size||ay>=size||t[ay*size+ax]<.015)continue;
   distance=Math.min(distance,Math.hypot(dx,dy));
  }
  const mix=Math.max(0,Math.min(1,(12-distance)/5));
  const i=((y+row)*input.width+x+col)*4;
  for(let c=0;c<3;c++)repaired.data[i+c]=Math.round(input.data[i+c]*(1-mix)+repaired.data[i+c]*mix);
 }
 return repaired;
}
