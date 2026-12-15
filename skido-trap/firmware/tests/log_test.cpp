// Run in the project folder with g++ -std=c++11 -Iinclude tests/log_test.cpp -o log_test && ./log_test
#include "ReadingLog.h"
#include <cassert>
#include <cstring>
using namespace skido;

int main(){
  static_assert(sizeof(Sample)==16,"Check the 48-hour buffer size");
  assert(!makeSample(0,NAN,50,24,-1,-1,-1).valid());
  assert(!makeSample(0,24,101,24,-1,-1,-1).valid());
  assert(relativeIndex(2100,-1,-1)==Missing);
  assert(relativeIndex(-1,550,2010)==Missing);
  assert(relativeIndex(2000,2800,1200)==50);
  assert(relativeIndex(2000,1200,2800)==50);
  assert(relativeIndex(300,2800,1200)==100);
  assert(relativeIndex(3000,2800,1200)==0);
  assert(relativeIndex(5,20,28)==Missing);
  char buf[RowBytes];
  auto s=makeSample(123,28.16f,77.62f,NAN,-1,-1,-1);
  encodeRow(buf,sizeof(buf),s,false);
  assert(!strcmp(buf,"[123,282,776,null,null,null,null]"));
  assert(!soilOK(s));
  auto probeOnly=makeSample(183,NAN,NAN,21.6,2100,3000,1200);
  assert(!probeOnly.valid()&&soilOK(probeOnly));
  encodeRow(buf,sizeof(buf),probeOnly,true);
  assert(!strcmp(buf,",[183,null,null,216,2100,50,null]"));
  assert(!soilOK(makeSample(0,20,30,-127,0,-1,-1)));
  Log<Capacity> log;
  for(size_t i=0;i<3*Capacity+7;++i){
    int v=i%2?1200:2800;
    log.add(makeSample(3+i*Period,27.6f,75,25,v,2800,1200));
    const Sample &last=log.at(log.size()-1);
    assert(last.wetMinutes==(i<Day ? Missing : 720));
  }
  assert(log.size()==2880);
  for(size_t i=0;i<Capacity;++i)
    assert(log.at(i).seconds==3+(Capacity*2+7+i)*Period);
  uint32_t now=log.at(Capacity-1).seconds+2*Period;
  log.add(makeSample(now,24,80,25,1000,3000,1100));
  assert(log.at(Capacity-1).wetMinutes==Missing);
  for(size_t i=1;i<=Day;++i)
    log.add(makeSample(now+i*Period,24,80,25,1000,3000,1100));
  assert(log.at(Capacity-1).wetMinutes==1440);
  now+=Period*(Day+1);
  log.add(makeSample(now,24,80,25,-1,3000,1100));
  assert(log.at(Capacity-1).wetMinutes==Missing);
  for(size_t i=1;i<=Day+1;++i){
    log.add(makeSample(now+i*Period,24,80,25,3000,3000,1100));
    assert(log.at(Capacity-1).wetMinutes==(i<=Day?Missing:0));
  }
  // Optional test output drives a simulated browser session.
  puts("PASS: DHT20 ranges, independent failures, packet format, ADC directions, time gaps, full day, rollover.");
}
