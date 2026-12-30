// Digital light sculpture derived from the user's supplied upright blob-frog
// reference: rounded pear body, cream belly, green-ring eyes, flat mouth,
// large dark golden thumbs-up on screen-left. Background is not copied.
                                      
                                                                                             

const outline          = [
  [43,3],[49,0],[58,0],[66,2],[72,6],[77,12],[80,21],[80,29],
  [83,37],[88,44],[92,53],[96,64],[98,77],[98,87],[94,94],[85,98],
  [73,100],[55,100],[38,99],[25,97],[19,93],[16,87],[10,84],[5,79],
  [2,70],[4,61],[11,53],[20,47],[27,39],[33,30],[36,19],[39,9],
]
const belly          = [
  [29,77],[31,67],[36,58],[43,53],[51,51],[61,53],[71,58],[79,66],
  [85,77],[87,88],[83,95],[74,98],[56,99],[40,97],[32,92],
]
const hand          = [
  [12,61],[17,55],[20,48],[20,40],[20,33],[23,29],[27,29],[30,32],
  [32,39],[31,46],[35,47],[41,47],[46,50],[47,54],[44,58],[48,61],
  [48,65],[44,69],[45,72],[42,77],[37,80],[29,80],[21,76],[16,70],
]
const scarf          = [
  [31,37],[42,39],[54,40],[67,39],[80,35],[83,40],[79,47],[68,50],
  [55,50],[43,48],[32,46],[29,42],
]
const scarfTail          = [
  [71,42],[79,43],[88,48],[93,55],[85,55],[82,60],[76,55],[71,49],
]

function sample(points         , tone        , edge         , step        )              {
  const result              = []
  points.slice(1).forEach(([x,y],index)=>{
    const [px,py]=points[index]
    const count=Math.max(1,Math.round(Math.hypot(x-px,y-py)/step))
    for(let i=0;i<count;i++){
      const t=i/count
      result.push({x:(px+(x-px)*t-50)/100,y:(py+(y-py)*t-50)/100,tone,edge})
    }
  })
  return result
}

function filled(poly         , step        , tone        , glint         )              {
  const result             =[]
  for(let row=0;row<=Math.ceil(100/step);row++) for(let col=0;col<=Math.ceil(100/step);col++){
    const px=col*step+((row*11+col*7)%7-3)*.22
    const py=row*step+((row*5+col*13)%7-3)*.22
    let inside=false
    for(let j=0,k=poly.length-1;j<poly.length;k=j++){
      const [a,b]=poly[j],[c,d]=poly[k]
      if((b>py)!==(d>py) && px<(c-a)*(py-b)/(d-b)+a) inside=!inside
    }
    if(inside)result.push({x:(px-50)/100,y:(py-50)/100,tone:glint!==undefined&&(row+col)%7===0?glint:tone,edge:false})
  }
  return result
}
function closed(poly         ,tone       ,step       ){return sample([...poly,poly[0]],tone,true,step)}
function eyeRing(x       ,y       ,rx       ,ry       )             {
  const pts        =[]
  for(let i=0;i<=28;i++){const a=i*Math.PI*2/28;pts.push([x+Math.cos(a)*rx,y+Math.sin(a)*ry])}
  return sample(pts,8,true,1.05)
}

export const frogFace = {
  eyes: [
    {x: .006, y: -.329, r: .046},
    {x: .198, y: -.315, r: .043},
  ],
  mouth: { x1: .035, y1: -.190, x2: .170, y2: -.182 },
}
export const frogHandOutline = hand.map(([x,y])=>[(x-50)/100,(y-50)/100]         )
export const frogOutline = outline.map(([x,y])=>[(x-50)/100,(y-50)/100]         )
export const frogPoints              = [
  ...filled(outline,4.5,0,1),...closed(outline,0,1.85),
  ...filled(belly,3.9,1,4),...closed(belly,1,3.4),
  // Right arm stays down, its warm shadow marks the body's curve.
  ...sample([[82,50],[86,62],[89,75],[89,86],[85,94]],5,false,2.7),
  ...filled(scarfTail,2.7,3,4),...closed(scarfTail,3,1.8),
  ...filled(scarf,2.4,3,4),...closed(scarf,3,1.55),
  ...sample([[31,40],[43,43],[55,44],[67,43],[80,39]],4,false,2.5),
  // Darker warm-gold palm, upright thumb and curled-knuckle creases.
  ...[
    ...filled(hand,2.7,6,5),...closed(hand,5,1.55),
    ...sample([[31,47],[35,48],[43,50]],5,false,1.95),
    ...sample([[29,57],[36,58],[44,58]],9,false,1.6),
    ...sample([[28,67],[35,68],[44,69]],9,false,1.6),
    ...sample([[22,34],[22,40],[24,45]],5,false,1.8),
  ].map(p=>({...p,layer:'hand'         })),
  ...eyeRing(50.6,17.1,5.1,5.7),...eyeRing(69.8,18.5,4.8,5.3),
  ...sample([[53.5,31],[57,32],[60.5,32.6],[64,32.2],[67,31.8]],9,false,1.2),
]