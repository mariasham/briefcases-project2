const schools = [
  { id: 'emory', name: 'Emory University School of Law', city: 'Atlanta', state: 'GA' },
  { id: 'georgia-state', name: 'Georgia State University College of Law', city: 'Atlanta', state: 'GA' },
  { id: 'uga', name: 'University of Georgia School of Law', city: 'Athens', state: 'GA' },
  { id: 'harvard', name: 'Harvard Law School', city: 'Cambridge', state: 'MA' },
  { id: 'ucla', name: 'UCLA School of Law', city: 'Los Angeles', state: 'CA' }
];

/**
 * Returns schools whose names contain the search term, ignoring case.
 * A blank search returns the full directory.
 */
function searchSchools(query = '') {
  const term = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return schools.filter((school) => school.name.toLowerCase().includes(term));
}

module.exports = { searchSchools };
