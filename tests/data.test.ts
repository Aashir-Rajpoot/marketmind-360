import {test,expect} from 'vitest';
import Papa from 'papaparse';
import {mergeLines,toRows,validate} from '../src/engine';
const a={orderId:'1',customerId:'c',date:'2026-01-02',product:'p',qty:1,price:10,cost:4};
test('merge keeps revenue',()=>{expect(mergeLines([a,{...a,qty:3,price:20}])).toEqual([{...a,qty:4,price:17.5}]);});
test('CSV export imports back',()=>{const csv=Papa.unparse(toRows([a]));expect(validate(Papa.parse<Record<string,string>>(csv,{header:true}).data).lines).toEqual([a]);});
