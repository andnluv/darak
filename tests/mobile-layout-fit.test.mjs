import test from 'node:test';
import assert from 'node:assert/strict';
import {wandPlacement} from '../wand-menu-fit.js';
import {mobileDraftCap} from '../mobile-input-height.js';
import {normalizeOptimization, DEFAULT_OPTIMIZATION} from '../optimization.js';
const mobile={left:0,top:0,width:390,height:844};
const anchor={left:38,top:420,bottom:455};
test('legacy settings survive with new independent default switches',()=>{
 const x=normalizeOptimization({scope:'always',effects:false,offscreen:false,motion:true,zoom:false,distance:4});
 assert.deepEqual(x,{scope:'always',effects:false,offscreen:false,motion:true,zoom:false,wandMenu:true,longInput:true,distance:4});
 assert.equal(DEFAULT_OPTIMIZATION.wandMenu,true);assert.equal(DEFAULT_OPTIMIZATION.longInput,true);
});
test('explicit disablers survive independently',()=>{
 assert.equal(normalizeOptimization({wandMenu:false,longInput:true}).wandMenu,false);
 assert.equal(normalizeOptimization({wandMenu:true,longInput:false}).longInput,false);
});
test('large menu fits above with a bounded scroll panel',()=>{
 const x=wandPlacement({viewport:mobile,button:anchor,naturalHeight:765,naturalWidth:182});
 assert.equal(x.top,8);assert.equal(x.maxHeight,404);assert.equal(x.left,38);assert.equal(x.maxWidth,374);
});
test('moves to larger bottom side if top does not fit',()=>{
 const x=wandPlacement({viewport:mobile,button:{left:20,top:50,bottom:85},naturalHeight:300,naturalWidth:200});
 assert.equal(x.top,93);assert.ok(x.top+300<844);
});
test('visual viewport offset, safe insets and horizontal clamping are included',()=>{
 const v={left:12,top:80,width:320,height:410},a={left:295,top:235,bottom:270};
 const x=wandPlacement({viewport:v,button:a,naturalWidth:400,naturalHeight:1000,insets:{top:20,bottom:15,left:5,right:12}});
 assert.ok(x.top>=100);assert.ok(x.top+x.maxHeight<=475);assert.ok(x.left>=20);assert.ok(x.left+x.maxWidth<=320);
});
test('when both sides are tiny keep the menu bounded to the visual viewport',()=>{
 const v={left:0,top:0,width:320,height:100},a={left:10,top:32,bottom:68};
 const x=wandPlacement({viewport:v,button:a,naturalHeight:600,naturalWidth:300});
 assert.equal(x.top,8);assert.equal(x.maxHeight,84);
});
test('40 percent cap follows visible viewport, not layout height; native minimum maintained',()=>{
 assert.equal(mobileDraftCap(844,37),337);assert.equal(mobileDraftCap(500,37),200);assert.equal(mobileDraftCap(80,37),37);assert.equal(mobileDraftCap(0,37),37);
});
