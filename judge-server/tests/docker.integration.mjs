import test from 'node:test';
import assert from 'node:assert/strict';
import { runTrusted } from '../.checks/judge/trusted.js';
const enabled=process.env.CODEFORGE_DOCKER_TESTS==='1';
const cases=[{input:'2 3',expectedOutput:'5'},{input:'-3 1',expectedOutput:'-2'}];
const examples=[
 ['C','c','#include <stdio.h>\nint main(){int a,b;scanf("%d%d",&a,&b);printf("%d",a+b);}', 'ACCEPTED'],
 ['C++','cpp','#include <iostream>\nint main(){int a,b;std::cin>>a>>b;std::cout<<a+b;}', 'ACCEPTED'],
 ['Python','python','a,b=map(int,input().split()); print(a+b)', 'ACCEPTED'],
 ['wrong output','python','print(0)', 'WRONG_ANSWER'],
 ['compilation error','cpp','int main( {', 'COMPILE_ERROR'],
 ['runtime error','python','raise Exception("failed")', 'RUNTIME_ERROR'],
 ['timeout','python','while True: pass', 'TIME_LIMIT_EXCEEDED'],
 ['output limit','python','while True: print("x"*65536)', 'OUTPUT_LIMIT_EXCEEDED']
];
for(const [name,language,code,expected] of examples) test(name,{skip:!enabled,timeout:40000},async()=>{
 const result=await runTrusted({language,code,testcases:cases,timeoutMs:5000,memoryLimitMb:128});
 assert.equal(result.verdict,expected);
 assert.equal(result.stdout,'');
 assert.equal(result.stderr,'');
});
