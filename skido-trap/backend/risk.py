"""Weather-based scouting prompts. No diagnosis, probabilities or treatment advice."""
import math

# Adjustable pilot values, pending local agronomist and field validation.
BPH_MINUTES = 180
MAX_VPD = 0.60
FUNGAL_MINUTES = 480
FRESH_SECONDS = 180


def vpd_kpa(air, rh):
    if air is None or rh is None:
        return None
    return round(0.6108 * math.exp(17.27 * air / (air + 237.3)) * (1 - rh / 100), 4)


def run(rows, qualifies):
    """Newest first. Require a continuous period, measured by timestamp differences."""
    if not rows:
        return 0
    last = first = rows[0]
    for i, r in enumerate(rows):
        if r['boot'] != first['boot'] or (i and not 45 <= last['ts'] - r['ts'] <= 75):
            break
        if r['air'] is None or r['rh'] is None or not qualifies(r):
            break
        last = r
    return (first['ts'] - last['ts']) // 60


def evaluate(rows, now):
    sample = rows[0] if rows else None
    def result(rule, state, message, ml, minutes=0, note=''):
        return dict(rule=rule, state=state, minutes=minutes, message=message,
                    ml=ml, note=note, goal=BPH_MINUTES if rule=='bph' else FUNGAL_MINUTES)
    def unavailable(text, ml):
        return [result(name, 'waiting', text, ml) for name in ('bph','brown_spot')]

    if not sample:
        return unavailable('Connect your trap to start monitoring.', 'നിരീക്ഷണത്തിന് ട്രാപ്പ് ബന്ധിപ്പിക്കുക.')
    if not 0 <= now - sample['ts'] <= FRESH_SECONDS:
        return unavailable('Readings are stale. Check power and Wi-Fi.', 'പുതിയ ഡാറ്റയില്ല. വൈഫൈയും വൈദ്യുതിയും പരിശോധിക്കുക.')
    if sample['vpd'] is None:
        return unavailable('Check DHT20 wiring. Temperature or humidity is missing.', 'DHT20 കണക്ഷൻ പരിശോധിക്കുക.')

    bph = run(rows, lambda r: 22 <= r['air'] <= 34 and r['rh'] >= 80 and r['vpd'] <= MAX_VPD)
    if bph >= BPH_MINUTES:
        hopper = result('bph', 'inspect', 'Humid canopy for 3+ hours. Check tiller bases just above the water for planthoppers.',
                        'ഈർപ്പം കൂടി. വെള്ളത്തിന് തൊട്ടുമുകളിൽ നെൽച്ചുവട്ടിൽ മുഞ്ഞയുണ്ടോ എന്ന് നോക്കുക.', bph)
    else:
        hopper = result('bph', 'monitor', 'Keep checking tiller bases. The low-VPD interval is under 3 hours.',
                        'പതിവായി നെൽച്ചുവടുകൾ പരിശോധിക്കുക. കുറഞ്ഞ VPD മൂന്ന് മണിക്കൂർ തികഞ്ഞിട്ടില്ല.', bph)

    # Water temperature adds field context only. It cannot replace measured leaf wetness.
    water = sample['water']
    if water is None:
        context = 'Water temperature unavailable.'
    else:
        delta = round(water - sample['air'], 1)
        context = f'Water {water:.1f} °C · water minus air {delta:+.1f} °C.'
        if abs(delta) >= 5:
            context += ' Check probe placement before interpreting the difference.'
    if sample['wet'] is None:
        fungal = result('brown_spot','waiting','Need validated wetness readings. Inspect leaves for dew and oval brown marks.',
                        'ഇലയിലെ നനവ് അളക്കണം. മഞ്ഞും തവിട്ടുപുള്ളികളും പരിശോധിക്കുക.',note=context)
    else:
        wet = run(rows,lambda r: r['wet']==1 and 16 <= r['air'] <= 36 and r['rh'] >= 86)
        if wet >= FUNGAL_MINUTES:
            fungal = result('brown_spot','inspect','8+ continuous humid, wet hours. Inspect leaves for oval brown marks and photograph any changes.',
                            'എട്ടു മണിക്കൂറിലേറെ നനവ്. ഇലകളിലെ തവിട്ടുപുള്ളികൾ പരിശോധിച്ച് ഫോട്ടോ എടുക്കുക.',wet,context)
        else:
            fungal = result('brown_spot','monitor','Tracking wet, humid conditions. The continuous interval is under 8 hours.',
                            'തുടർച്ചയായ നനവും ഉയർന്ന ഈർപ്പവും എട്ട് മണിക്കൂർ തികഞ്ഞിട്ടില്ല.',wet,context)
    return [hopper, fungal]
