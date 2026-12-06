// Original small exercises. Expected outputs are calculated from deterministic reference functions.
const inputs = ['', '0', '-5 0 5', '1 2 3 4 5', '-9 -7 -3', '1000000000 -1000000000 7',
  Array.from({length:1000},(_,i)=>String(i-500)).join(' ')];
const definitions = [
  { id:'cf-stream-sum',title:'Stream Sum',description:'Read whitespace-separated integers until EOF and print their sum. The empty stream has sum 0. At most 1000 integers, each between -1000000000 and 1000000000.',solve: values=>values.reduce((a,b)=>a+b,0) },
  { id:'cf-positive-count',title:'Positive Count',description:'Read whitespace-separated integers until EOF. Print how many are strictly greater than zero. At most 1000 integers, each between -1000000000 and 1000000000.',solve: values=>values.filter(x=>x>0).length },
  { id:'cf-range-width',title:'Range Width',description:'Read whitespace-separated integers until EOF. Print maximum minus minimum. Print 0 for an empty stream. At most 1000 integers, each between -1000000000 and 1000000000.',solve: values=>values.length?Math.max(...values)-Math.min(...values):0 }
];
export const demoProblems = definitions.map(p=>({
  id:p.id,title:p.title,description:p.description,difficulty:'Easy',
  starterCode:{c:'#include <stdio.h>\nint main(void) { return 0; }\n',cpp:'#include <iostream>\nint main() { return 0; }\n',python:'import sys\n'},
  testcases:inputs.map((input,i)=>({input,expectedOutput:String(p.solve(input.trim()?input.trim().split(/\s+/).map(Number):[])),isSample:i<2}))
}));
