'use client';

import {useState} from 'react';
import type {PublicComment} from '@/lib/storefront-comments';
import {api,Area,Field,Form,val} from './forms';

export function CustomerComments({comments,product=null,title='Customer comments'}:{comments:PublicComment[];product?:string|null;title?:string}){
 const [submitted,setSubmitted]=useState(false);
 return <section className="shell section comment-section" id="customer-comments" aria-labelledby="customer-comments-title">
  <h2 id="customer-comments-title">{title}</h2>
  {comments.length>0&&<ul className="comment-list">{comments.map(comment=><li className="panel" key={comment.id}>
   <strong>{comment.author}</strong><p className="comment-text">{comment.body}</p>
   {comment.owner_reply&&<div className="comment-reply"><strong>SHASPER</strong><p className="comment-text">{comment.owner_reply}</p></div>}
  </li>)}</ul>}
  <details className="panel"><summary>Leave a comment</summary><p>Comments appear after review. Use a display name and leave out personal or order details.</p>
   {submitted?<p className="feedback" role="status">Your comment was sent for review.</p>:<Form label="Submit comment" onSubmit={async data=>{
    await api('/api/store/comment',{product,author:val(data,'name'),body:val(data,'comment')});setSubmitted(true);
   }}><Field name="name" label="Display name" required/><Area name="comment" label="Comment" required/></Form>}
  </details>
 </section>;
}
