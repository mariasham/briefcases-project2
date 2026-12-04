const atlas = require('us-atlas/states-albers-10m.json');
const { feature } = require('topojson-client');
const { geoPath } = require('d3-geo');

const stateCodesById = {
  '01': 'AL', '02': 'AK', '04': 'AZ', '05': 'AR', '06': 'CA',
  '08': 'CO', '09': 'CT', '10': 'DE', '12': 'FL', '13': 'GA',
  '15': 'HI', '16': 'ID', '17': 'IL', '18': 'IN', '19': 'IA',
  '20': 'KS', '21': 'KY', '22': 'LA', '23': 'ME', '24': 'MD',
  '25': 'MA', '26': 'MI', '27': 'MN', '28': 'MS', '29': 'MO',
  '30': 'MT', '31': 'NE', '32': 'NV', '33': 'NH', '34': 'NJ',
  '35': 'NM', '36': 'NY', '37': 'NC', '38': 'ND', '39': 'OH',
  '40': 'OK', '41': 'OR', '42': 'PA', '44': 'RI', '45': 'SC',
  '46': 'SD', '47': 'TN', '48': 'TX', '49': 'UT', '50': 'VT',
  '51': 'VA', '53': 'WA', '54': 'WV', '55': 'WI', '56': 'WY'
};

const draw = geoPath();
const states = feature(atlas, atlas.objects.states).features
  .filter((shape) => Object.hasOwn(stateCodesById, shape.id))
  .map((shape) => {
    const [x, y] = draw.centroid(shape);
    return {
      code: stateCodesById[shape.id],
      name: shape.properties.name,
      outline: draw(shape),
      x,
      y
    };
  })
  .sort((left, right) => left.name.localeCompare(right.name));

/** Builds the map markers and finds the schools in the selected state. */
function buildStateMap(schools, requestedState) {
  const code = typeof requestedState === 'string' ? requestedState.trim().toUpperCase() : '';
  const selectedState = states.find((state) => state.code === code);
  const counts = new Map();

  for (const school of schools) {
    counts.set(school.state, (counts.get(school.state) || 0) + 1);
  }

  return {
    states: states.map((state) => ({ ...state, count: counts.get(state.code) || 0 })),
    selectedState,
    schools: selectedState ? schools.filter((school) => school.state === code) : []
  };
}

module.exports = { buildStateMap };