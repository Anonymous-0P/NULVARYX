import test from 'node:test'
import assert from 'node:assert/strict'
import {handshake} from '../../packages/visualization-engine/tcp.ts'
test("TCP synchronizes independently and empty ACK retains the client's next sequence",()=>{
 for(const a of [100,400,700])for(const b of [300,900,1200]){
  const frames=handshake(a,b)
  assert.deepEqual(frames.map(f=>f.flag),["LISTEN","SYN","SYN + ACK","ACK"])
  assert.deepEqual(frames.map(f=>f.seq),[null,a,b,a+1])
  assert.deepEqual(frames.map(f=>f.ack),[null,null,a+1,b+1])
  assert.deepEqual(frames[3].clientState,frames[3].serverState)
  assert.equal(frames[3].clientState,"ESTABLISHED")
 }
})
