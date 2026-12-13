const groups=[
 ['controllers','Gaming controllers','controller','Apex Wireless Controller','Nova Wired Controller'],
 ['playstation','PlayStation consoles','console','Arc Gaming Console Concept','Arc Compact Console Concept'],
 ['xbox','Xbox accessories','controller','Orbit Controller Concept','Orbit Dock Concept'],
 ['keyboards','Gaming keyboards','keyboard','Flux 75 Mechanical Keyboard','Cipher Compact Keyboard'],
 ['mice','Gaming mice','mouse','Phantom Wireless Mouse','Vector Gaming Mouse'],
 ['kits','Keyboard and mouse kits','keyboard','Flux Gaming Combo','Cipher Desk Combo'],
 ['headsets','Gaming headsets','headset','Pulse Gaming Headset','Pulse Lite Headset'],
 ['headphones','Wireless headphones','headset','Sonic Wireless Headphones','Sonic Studio Headphones'],
 ['earbuds','Wireless earbuds','earbuds','Echo Wireless Earbuds','Echo Mini Earbuds'],
 ['led','LED strip lights','rgb','Prism RGB Light Strip','Prism Desk Light Strip'],
 ['rgb','RGB gaming accessories','rgb','Aura RGB Light Bar','Spectrum Desk Lighting'],
 ['speakers','Bluetooth speakers','speaker','Wave Portable Speaker','Wave Mini Speaker'],
 ['watches','Smartwatches','watch','Tempo Smartwatch','Tempo Active Watch'],
 ['charging','Charging accessories','charger','Volt Charging Station','Volt Compact Charger'],
 ['power','Power banks','power','Volt Portable Power Bank','Volt Pocket Power Bank'],
 ['phone','Phone accessories','phone','Edge Phone Stand','Edge Desk Phone Mount'],
 ['computer','Computer accessories','keyboard','Grid Desk Accessory Kit','Grid Compact Desk Kit'],
 ['trending','Trending gadgets','controller','Apex Controller Concept','Sonic Audio Concept']
] as const;
export const seeds=groups.map(([slug,name,image,a,b],i)=>({slug,name,image,position:i,products:[a,b].map((name,j)=>({
 name,slug:name.toLowerCase().replaceAll(/[^a-z0-9]+/g,'-'),price:[4999,24999,4499,5999,3499,5499,4499,5499,2999,1899,2499,3699,4999,2299,2999,1299,3899,3999][i]+j*500,
 promo:i===8&&j===0?2499:null,
 data:{brand:'SHASPER Demo',summary:'Illustrative '+groups[i][1].toLowerCase()+' listing.',description:'A demonstration product for exploring SHASPER’s reservation experience. Photography illustrates the product category. Final specifications and supplier availability will be published with live inventory.',specs:'Demonstration listing. Specifications are pending supplier confirmation.',compatibility:'Confirm compatibility with SHASPER before reserving an actual product.',condition:'Demonstration listing',images:['/images/'+image+'.webp'],variants:i===1?[]:['Midnight','Arctic'],availability:'available',deliveryDays:'2–4 working days',deliveryFee:500,warranty:'Warranty terms will be confirmed before a live sale.',featured:j===0,fresh:j===1,tag:j===0&&[0,3,6,8].includes(i)?['Bestseller','New arrival','Popular','Deal'][[0,3,6,8].indexOf(i)]:undefined}
}))}));
