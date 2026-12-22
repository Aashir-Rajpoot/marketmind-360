import {test,expect} from 'vitest';
import {products,pairs} from '../src/engine';
const l=(orderId:string,product:string,date:string,price:number,cost:number|null)=>({orderId,customerId:'c',date,product,qty:1,price,cost});
const d=[l('1','A','2026-01-01',10,null),l('2','A','2026-03-01',30,10),l('2','B','2026-03-01',10,5)];
test('product totals',()=>{const [a,b]=products(d);expect([a.revenue,a.share,a.profit,a.recent,a.previous]).toEqual([40,0.8,null,30,10]);expect(b.margin).toBe(0.5);});
test('pairs',()=>{expect(pairs(d)).toEqual([['A + B',1]]);});
