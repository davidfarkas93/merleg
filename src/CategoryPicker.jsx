import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import { displayCategoryName } from './model';
import { categoryGroupsForPicker, normalizeCategorySearch } from './category-picker';
import './category-picker.css';

export default function CategoryPicker({id, value, onChange, categories, groups = [], disabled=false, placeholder='Kategória nélkül', clearValue='', extraOptions=[], ariaLabel}) {
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[expanded,setExpanded]=useState(null),[collapsedSearch,setCollapsedSearch]=useState(()=>new Set());
 const button=useRef(null),dialog=useRef(null),search=useRef(null),closeButton=useRef(null);
 const selected=categories.find(c=>c.id===value),extra=extraOptions.find(c=>c.id===value);
 const label=selected?displayCategoryName(selected.name):extra?.name||placeholder;
 const filtered=useMemo(()=>categoryGroupsForPicker(categories,groups,query),[categories,groups,query]);
 const matchingExtra=extraOptions.filter(x=>!normalizeCategorySearch(query)||normalizeCategorySearch(x.name).includes(normalizeCategorySearch(query)));
 function close(){setOpen(false);requestAnimationFrame(()=>button.current?.focus())}
 function begin(){if(disabled)return;setQuery('');setCollapsedSearch(new Set());setExpanded(selected?.group_id||null);setOpen(true)}
 function choose(id){onChange(id);close()}
 useEffect(()=>{
  if(!open)return;
  const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
  if(window.matchMedia?.('(pointer: fine)').matches) search.current?.focus();else closeButton.current?.focus();
  function key(e){
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return}
   if(e.key!=='Tab')return;
   const focusable=[...dialog.current.querySelectorAll('button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])')].filter(el=>el.offsetParent!==null);
   if(!focusable.length)return;
   const first=focusable[0],last=focusable.at(-1);
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
  }
  document.addEventListener('keydown',key,true);
  return()=>{document.removeEventListener('keydown',key,true);document.body.style.overflow=oldOverflow};
 },[open]);
 return <><button type="button" id={id} ref={button} className="category-picker-trigger" onClick={begin} disabled={disabled} aria-label={ariaLabel ? `${ariaLabel}: ${label}` : undefined} aria-haspopup="dialog" aria-expanded={open}><span>{label}</span><ChevronDown size={17}/></button>{open&&createPortal(<div className="category-picker-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><section className="category-picker-dialog" role="dialog" aria-modal="true" aria-labelledby="category-picker-title" ref={dialog}>
  <header className="category-picker-header"><div><span>KATEGÓRIÁK</span><h2 id="category-picker-title">Válassz kategóriát</h2></div><button type="button" ref={closeButton} className="category-picker-close" onClick={close} aria-label="Kategóriaválasztó bezárása"><X size={20}/></button></header>
  <div className="category-picker-search"><Search size={19}/><input ref={search} type="search" value={query} onChange={e=>{setQuery(e.target.value);setCollapsedSearch(new Set())}} placeholder="Kategória vagy csoport keresése" aria-label="Kategória keresése"/>{query&&<button type="button" onClick={()=>{setQuery('');search.current?.focus()}} aria-label="Keresés törlése"><X size={16}/></button>}</div>
  <div className="category-picker-list"><button type="button" className={`category-picker-option category-picker-clear ${value===clearValue?'is-selected':''}`} onClick={()=>choose(clearValue)}><span>{placeholder}</span>{value===clearValue&&<Check size={18}/>}</button>{matchingExtra.map(x=><button type="button" key={x.id} className={`category-picker-option ${value===x.id?'is-selected':''}`} onClick={()=>choose(x.id)}><span>{x.name}</span>{value===x.id&&<Check size={18}/>}</button>)}
  {filtered.map(group=>{const searching=Boolean(normalizeCategorySearch(query)),show=searching?!collapsedSearch.has(group.id):expanded===group.id;return <section className="category-picker-group" key={group.id}><button type="button" className="category-picker-group-toggle" aria-expanded={show} onClick={()=>{if(searching)setCollapsedSearch(prev=>{const next=new Set(prev);if(show)next.add(group.id);else next.delete(group.id);return next});else setExpanded(show?null:group.id)}}><span>{group.name}</span><small>{group.categories.length}</small>{show?<ChevronDown size={17}/>:<ChevronRight size={17}/>}</button>{show&&<div>{group.categories.map(category=><button type="button" key={category.id} className={`category-picker-option ${value===category.id?'is-selected':''}`} onClick={()=>choose(category.id)}><span>{displayCategoryName(category.name)}</span>{value===category.id&&<Check size={18}/>}</button>)}</div>}</section>})}
  {!filtered.length&&!matchingExtra.length&&<p className="category-picker-empty">Nincs találat. Próbálj másik kifejezést.</p>}</div>
 </section></div>,document.body)}</>;
}
