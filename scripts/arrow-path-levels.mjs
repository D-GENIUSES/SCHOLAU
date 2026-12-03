// Construct in reverse removal order: every new head has a clear exit ray.
const sizes = [[5,6],[6,7],[7,8],[8,9],[9,10],[10,11],[10,12],[11,13],[12,14],[13,15],[14,17],[14,18]];
const dx = [0,1,0,-1], dy = [-1,0,1,0];
function generate(width,height,seed,ordinal) {
  let state=seed;
  const random=()=>{ state=(Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296; };
  const used=new Set(), paths=[], cells=[];
  const neighbor=(p,d)=>{const x=p%width+dx[d],y=Math.floor(p/width)+dy[d];return x<0||x>=width||y<0||y>=height?-1:y*width+x;};
  while(used.size<width*height) {
    const candidates=[];
    for(let head=0;head<width*height;head++) if(!used.has(head)) for(let d=0;d<4;d++) {
      const ray=new Set();let p=neighbor(head,d),clear=true;
      while(p>=0){if(used.has(p)){clear=false;break;}ray.add(p);p=neighbor(p,d);}
      if(!clear)continue;
      const trail=[head],seen=new Set(trail),target=3+Math.floor(random()*(3+Math.floor(ordinal/2)));
      // The last segment must align with the arrowhead.
      const behind=neighbor(head,(d+2)%4);
      if(behind>=0&&!used.has(behind)&&!ray.has(behind)){trail.push(behind);seen.add(behind);}
      while(trail.length>1&&trail.length<target) {
        const choices=[0,1,2,3].map(direction=>neighbor(trail.at(-1),direction)).filter(point=>point>=0&&!used.has(point)&&!seen.has(point)&&!ray.has(point));
        if(!choices.length)break;
        const point=choices[Math.floor(random()*choices.length)];trail.push(point);seen.add(point);
      }
      candidates.push({path:trail.reverse(),direction:d,score:trail.length+random()*4});
    }
    if(!candidates.length)break;
    candidates.sort((a,b)=>b.score-a.score);
    const choice=candidates[Math.floor(random()*Math.min(6,candidates.length))];
    paths.push(choice.path);cells.push(choice.direction);choice.path.forEach(point=>used.add(point));
  }
  return {paths,cells};
}
export function arrowPathDifficulty(level) {
  const owner=new Map(level.paths.flatMap((path,arrow)=>path.map(point=>[point,arrow])));
  const depth=Array(level.paths.length).fill(1);
  let bends=0;
  for(let arrow=level.paths.length-1;arrow>=0;arrow--){
    const path=level.paths[arrow],direction=level.cells[arrow];
    let x=path.at(-1)%level.width+dx[direction],y=Math.floor(path.at(-1)/level.width)+dy[direction];
    while(x>=0&&x<level.width&&y>=0&&y<level.height){const blocker=owner.get(y*level.width+x);if(blocker!==undefined)depth[arrow]=Math.max(depth[arrow],1+depth[blocker]);x+=dx[direction];y+=dy[direction];}
    for(let i=2;i<path.length;i++)if(path[i]-path[i-1]!==path[i-1]-path[i-2])bends++;
  }
  return {arrows:level.paths.length,bends,depth:Math.max(...depth)};
}
export function createArrowPathLevels(harder = false){
  let previous={arrows:1,bends:0,depth:1};
  return sizes.map(([baseWidth,baseHeight],i)=>{
    const width = harder ? Math.min(14, baseWidth + 2) : baseWidth;
    const height = harder ? baseHeight + 2 : baseHeight;
    let selected; let selectedScore;
    for(let attempt=0;attempt<100;attempt++){
      const level={id:`${harder ? "arrows-dense" : "arrows-path"}-${String(i+1).padStart(2,"0")}`,game:"arrows",ordinal:i+1,version:3,width,height,...generate(width,height,1709*(i+1)+attempt*31,i+1)};
      const score=arrowPathDifficulty(level);
      if(score.arrows>=previous.arrows+1&&score.bends>=previous.bends&&score.depth>=previous.depth&&score.depth<=2+Math.floor(i/3)&&(!selectedScore||score.arrows<selectedScore.arrows||(score.arrows===selectedScore.arrows&&score.bends<selectedScore.bends))){selected=level;selectedScore=score;}
    }
    if(!selected)throw new Error(`Cannot create progressive level ${i+1}`);
    previous=selectedScore;return selected;
  });
}
