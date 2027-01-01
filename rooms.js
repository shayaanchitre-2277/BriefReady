// Volatile rooms: possession of an unguessable capability grants access for 30 minutes.
const rooms=new Map()
const {randomBytes}=require('node:crypto')
module.exports=async function room(req,res){
  const send=(code,data)=>res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(data))
  for(const [id,r] of rooms) if(r.until<=Date.now()) rooms.delete(id)
  if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send(400,{})
  let raw=''
  try{
    req.setEncoding('utf8')
    for await(const part of req){
      raw+=part
      if(raw.length>50000)return send(413,{})
    }
    const {id,op,text,comment,version}=JSON.parse(raw)
    const valid=typeof text==='string' && text.trim() && text.length<=8000
    if(op==='create'){
      if(!valid)return send(400,{})
      if(rooms.size>=75)return send(429,{})
      const key=randomBytes(24).toString('hex')
      rooms.set(key,{text,version:1,comments:[],until:Date.now()+1800000})
      return send(200,{id:key})
    }
    const r=rooms.get(id)
    if(!r)return send(404,{})
    if(op==='publish'){
      if(version!==r.version)return send(409,{})
      if(!valid)return send(400,{})
      r.text=text
      r.version++
    }else if(op==='comment'){
      if(typeof comment!=='string'||!comment.trim()||comment.length>400||r.comments.length>=40)return send(400,{})
      r.comments.push({text:comment,version:r.version})
    }else if(op!=='read')return send(400,{})
    send(200,r)
  }catch{send(400,{})}
}
