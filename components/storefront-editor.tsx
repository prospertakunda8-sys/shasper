'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {bannerImages,bannerLinks,defaultHome,type HomeContent} from '@/lib/home-content';
import type {Comment} from '@/lib/storefront-comments';
import {api,Area,Field,Form,val} from './forms';

const slideFields={tag:'Collection label',first:'Headline first line',second:'Headline second line',accent:'Emphasized words',link:'Button text'} as const;
const sectionFields={categories:'Category heading',trending:'Trending heading',newest:'New arrivals heading',deals:'Deals heading',recommended:'Recommended heading',process:'Reservation heading',faq:'FAQ heading',support:'Support heading',comments:'Comments heading',newsletter:'Newsletter heading'} as const;
type Slide=HomeContent['slides'][number];
type Row={key:number;slide:Slide};
const groupNames={perks:'Store benefits',steps:'Reservation steps',faq:'Frequently asked questions'} as const;

export function StorefrontEditor({initial,announcement}:{initial:HomeContent;announcement:string}){
 const [tiles,setTiles]=useState<Row[]>(()=>initial.slides.map((slide,key)=>({key,slide})));
 const [nextKey,setNextKey]=useState(3);
 const [uploading,setUploading]=useState(false);
 const [uploadError,setUploadError]=useState('');

 function update(key:number,values:Partial<Slide>){
  setTiles(rows=>rows.map(row=>row.key===key?{...row,slide:{...row.slide,...values}}:row));
 }
 function move(index:number,offset:number){
  setTiles(rows=>{
   const next=[...rows];
   [next[index],next[index+offset]]=[next[index+offset],next[index]];
   return next;
  });
 }
 async function upload(key:number,file?:File){
  if(!file)return;
  setUploading(true);setUploadError('');
  try{
   const form=new FormData();form.set('file',file);
   const result=await api<{path:string}>('/api/admin/upload',form);
   update(key,{image:result.path});
  }catch(error){setUploadError(error instanceof Error?error.message:'Could not upload the banner.');}
  finally{setUploading(false);}
 }

 return <Form label="Publish homepage" success="Homepage published." disabled={uploading} onSubmit={async data=>{
  const sections=Object.fromEntries(Object.keys(sectionFields).map(key=>[key,val(data,'section-'+key)]));
  const groups=Object.fromEntries((Object.keys(groupNames) as Array<keyof typeof groupNames>).map(group=>[
   group,initial[group].map((_,i)=>({title:val(data,`${group}-title-${i}`),copy:val(data,`${group}-copy-${i}`)}))
  ]));
  await api('/api/admin/storefront',{announcement:val(data,'announcement'),home:{slides:tiles.map(row=>row.slide),sections,...groups,supportCopy:val(data,'supportCopy'),newsletterCopy:val(data,'newsletterCopy')}});
 }}>
  <section className="panel"><h2>Announcement bar</h2><Field name="announcement" label="Announcement text" defaultValue={announcement} hint="This appears above the store navigation."/></section>
  <section className="panel"><h2>Homepage banners</h2><p>Choose up to three banners. The first one opens with the homepage.</p>
   {uploadError&&<p role="alert" className="feedback error">{uploadError}</p>}
   {tiles.map(({key,slide},index)=><details className="panel admin-gap" key={key} open={index===0?true:undefined}>
    <summary>Banner {index+1} · {slide.tag}</summary>
    <div className="admin-editor-grid admin-gap"><div className="app-form">
     <img className="storefront-banner-preview" src={slide.image} alt={`Banner ${index+1} preview`}/>
     <label className="field">Banner {index+1} image<select value={slide.image} onChange={e=>update(key,{image:e.target.value})}>
      {bannerImages.map((image,i)=><option value={image} key={image}>SHASPER image {i+1}</option>)}
      {!bannerImages.some(image=>image===slide.image)&&<option value={slide.image}>Uploaded image</option>}
     </select></label>
     <label className="field">Upload banner {index+1} image<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={e=>{void upload(key,e.target.files?.[0]);e.currentTarget.value='';}}/></label>
    </div><div className="app-form">
     {Object.entries(slideFields).map(([field,label])=>{const name=field as keyof typeof slideFields;return <label className="field" key={name}>Banner {index+1} {label.toLowerCase()}<input required maxLength={72} value={slide[name]} onChange={e=>update(key,{[name]:e.target.value})}/></label>;})}
     <label className="field">Banner {index+1} description<textarea required maxLength={360} rows={3} value={slide.description} onChange={e=>update(key,{description:e.target.value})}/></label>
     <label className="field">Banner {index+1} button destination<select value={slide.href} onChange={e=>update(key,{href:e.target.value as Slide['href']})}>{Object.entries(bannerLinks).map(([href,label])=><option value={href} key={href}>{label}</option>)}</select></label>
    </div></div>
    <div className="admin-pills admin-gap"><button type="button" className="button secondary" disabled={index===0||uploading} onClick={()=>move(index,-1)}>Move earlier</button><button type="button" className="button secondary" disabled={index===tiles.length-1||uploading} onClick={()=>move(index,1)}>Move later</button><button type="button" className="button secondary" disabled={tiles.length===1||uploading} onClick={()=>setTiles(rows=>rows.filter(row=>row.key!==key))}>Remove banner</button></div>
   </details>)}
   <button type="button" className="button secondary admin-gap" disabled={tiles.length>=3||uploading} onClick={()=>{setTiles(rows=>[...rows,{key:nextKey,slide:defaultHome.slides[rows.length]}]);setNextKey(key=>key+1);}}>Add banner</button>
  </section>
  <details className="panel"><summary>Homepage headings and descriptions</summary><div className="fields-grid admin-gap">
   {Object.entries(sectionFields).map(([key,label])=><Field key={key} name={'section-'+key} label={label} defaultValue={initial.sections[key as keyof HomeContent['sections']]} required/>)}
   <Area name="supportCopy" label="Support description" defaultValue={initial.supportCopy} required/>
   <Area name="newsletterCopy" label="Newsletter description" defaultValue={initial.newsletterCopy} required/>
  </div></details>
  {Object.entries(groupNames).map(([key,label])=><details key={key} className="panel"><summary>{label}</summary><div className="admin-editor-grid admin-gap">{initial[key as keyof typeof groupNames].map((group,i)=><div className="app-form" key={i}><Field name={`${key}-title-${i}`} label={`${label} ${i+1} title`} defaultValue={group.title} required/><Area name={`${key}-copy-${i}`} label={`${label} ${i+1} text`} defaultValue={group.copy} required/></div>)}</div></details>)}
 </Form>;
}

export function CommentModeration({comments}:{comments:Comment[]}){
 const router=useRouter();
 return comments.length?<div className="admin-editor-grid">{comments.map(comment=><section className="panel" key={comment.id}>
  <h2>{comment.author}</h2><p>{comment.slug?<Link href={'/product/'+comment.slug}>{comment.product}</Link>:<Link href="/#customer-comments">Homepage</Link>}</p><p className="comment-text">{comment.body}</p>
  <Form label="Save comment decision" success="Comment updated." onSubmit={async data=>{
   await api('/api/admin/comment',{id:comment.id,status:val(data,'status'),reply:val(data,'reply')});router.refresh();
  }}>
   <label className="field">Visibility<select name="status" defaultValue={comment.status}><option value="pending">Pending</option><option value="published">Published</option><option value="hidden">Hidden</option></select></label>
   <Area name="reply" label="Public reply from SHASPER" defaultValue={comment.owner_reply}/>
  </Form>
 </section>)}</div>:<p>No comments in this view.</p>;
}
