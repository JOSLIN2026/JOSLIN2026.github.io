#pragma once
#include <stdint.h>
#include <stddef.h>
#include <math.h>
#include <stdio.h>

namespace skido {
constexpr int16_t Missing = -32768;
constexpr uint32_t Period = 60;
constexpr size_t Day = 24UL * 3600 / Period;
constexpr size_t Capacity = 2 * Day;
struct Sample {
  uint32_t seconds;
  int16_t air10, rh10, probe10;      // Tenths. One missing sensor never erases another.
  int16_t adc, index, wetMinutes;    // 0..4095, 0..100 relative index, rolling minutes
  bool valid() const { return air10 != Missing && rh10 != Missing; }
};

inline int16_t tenths(float v, float lo, float hi) {
  if (!isfinite(v) || v < lo || v > hi) return Missing;
  return static_cast<int16_t>(lroundf(v*10));
}
inline int16_t relativeIndex(int raw, int dry, int wet) {
  if (raw < 0 || raw > 4095 || dry < 0 || wet < 0 || dry > 4095 || wet > 4095 ||
      (wet-dry < 100 && dry-wet < 100)) return Missing;
  const long n = lroundf(100.0f*(raw-dry)/(wet-dry));
  return n < 0 ? 0 : (n > 100 ? 100 : static_cast<int16_t>(n));
}
inline Sample makeSample(uint32_t secs, float air, float rh, float probe, int raw,
                         int dry, int wet) {
  Sample s = {secs, tenths(air,-10,65), tenths(rh,0,100), tenths(probe,-55,125),
              Missing, relativeIndex(raw,dry,wet), Missing};
  if (!s.valid()) s.air10 = s.rh10 = Missing;
  if (raw >= 0 && raw <= 4095) s.adc = static_cast<int16_t>(raw);
  return s;
}
inline bool soilOK(const Sample& s) {
  return s.probe10 >= -100 && s.probe10 <= 650;
}

template <size_t N> class Log {
  static_assert(N>0,"One slot required");
  Sample slots[N];
  size_t first=0, used=0;
 public:
  size_t size() const { return used; }
  const Sample &at(size_t i) const { return slots[(first+i)%N]; }
  void add(Sample s, int threshold=50) {
    // Require an entire day, including a starting observation. Count one
    // minute at the end of each consecutive interval. Never fill a gap.
    s.wetMinutes = Missing;
    if (used >= Day && s.index != Missing) {
      const Sample &start = at(used-Day);
      bool complete = start.index != Missing && s.seconds-start.seconds == Day*Period;
      uint32_t previous = start.seconds;
      int minutes=0;
      for (size_t j=1; complete && j<=Day; ++j) {
        const Sample& cur = j==Day ? s : at(used-Day+j);
        complete = cur.index != Missing && cur.seconds-previous == Period;
        if (cur.index >= threshold) ++minutes;
        previous=cur.seconds;
      }
      if (complete) s.wetMinutes=static_cast<int16_t>(minutes);
    }
    slots[(first+used)%N]=s;
    if(used<N) ++used;
    else first=(first+1)%N;
  }
};

constexpr size_t RowBytes = 72;
inline int encodeRow(char *buf, size_t len, const Sample &s, bool comma) {
  char v[6][8];
  const int16_t fields[] = {s.air10,s.rh10,s.probe10,s.adc,s.index,s.wetMinutes};
  for(int i=0;i<6;++i) {
    if(fields[i]==Missing) snprintf(v[i],sizeof(v[i]),"null");
    else snprintf(v[i],sizeof(v[i]),"%d",static_cast<int>(fields[i]));
  }
  return snprintf(buf,len,"%s[%lu,%s,%s,%s,%s,%s,%s]",comma?",":"",
      (unsigned long)s.seconds,v[0],v[1],v[2],v[3],v[4],v[5]);
}
}
