import json,numpy as np,onnxruntime as ort
from PIL import Image,ImageFilter
r=json.load(open('package/dist/resources.json'))['/models/medium'];b=b''.join(open('package/dist/'+(c['hash'] if isinstance(c,dict) else c),'rb').read() for c in r['chunks'])
so=ort.SessionOptions();so.intra_op_num_threads=3;s=ort.InferenceSession(b,so);i=s.get_inputs()[0];print(i.name,i.shape,i.type)
im=Image.open('a.webp').convert('RGB');box=(50,20,470,440);h=im.crop(box);x=np.asarray(h.resize((1024,1024),Image.LANCZOS),'f4')
o=s.run(None,{i.name:((x-128)/256).transpose(2,0,1)[None].astype('f4')})[0].squeeze();print(o.shape,o.min(),o.max())
Image.fromarray((np.clip(o,0,1)*255).astype('u1')).save('mask.png')
x=x/255;a=np.clip(o,0,1)[...,None]
v=np.concatenate([x*a+np.array([.93,.9,.98])*(1-a),np.repeat(a,3,2)],1);Image.fromarray((v*255).astype('u1')).save('v.png')
