const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const starterSchools = [
  { id: 'emory', name: 'Emory University School of Law', city: 'Atlanta', state: 'GA', url: 'https://law.emory.edu/admission/juris-doctor-jd/' },
  { id: 'georgia-state', name: 'Georgia State University College of Law', city: 'Atlanta', state: 'GA', url: 'https://law.gsu.edu/admissions/how-to-apply/jd/' },
  { id: 'uga', name: 'University of Georgia School of Law', city: 'Athens', state: 'GA', url: 'https://law.uga.edu/jd-admissions' },
  { id: 'harvard', name: 'Harvard Law School', city: 'Cambridge', state: 'MA', url: 'https://hls.harvard.edu/jdadmissions/apply-to-harvard-law-school/jdapplicants/' },
  { id: 'ucla', name: 'UCLA School of Law', city: 'Los Angeles', state: 'CA', url: 'https://law.ucla.edu/admissions/jd-admissions' }
];

const stateCodes = new Set(
  'AK AL AR AZ CA CO CT DE FL GA HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY'.split(' ')
);

/** Creates a school directory backed by the given JSON file. */
const applicationStatuses = ['Planned', 'Applied', 'Accepted', 'Rejected', 'Waitlisted'];
function createSchoolDirectory(dataFile) {
  function readSchools() {
    try {
      return JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return starterSchools;
      throw error;
    }
  }

  /** Finds schools by partial name, ignoring capitalization. */
  function searchSchools(query = '') {
    const term = query.trim().toLowerCase();
    return readSchools().filter((school) => school.name.toLowerCase().includes(term));
  }

  /** Returns the school with the given ID, if it exists. */
  function findSchool(id) {
    return readSchools().find((school) => school.id === id);
  }

  /** Validates the submitted fields and saves a new school when they are valid. */
  function addSchool(input) {
    const clean = (value) => typeof value === 'string' ? value.trim() : '';
    const school = {
      name: clean(input.name),
      city: clean(input.city),
      state: clean(input.state).toUpperCase(),
      url: clean(input.url)
    };
    const errors = [];

    if (!school.name || school.name.length > 150) errors.push('Enter a school name of up to 150 characters.');
    if (!school.city || school.city.length > 100) errors.push('Enter a city of up to 100 characters.');
    if (!stateCodes.has(school.state)) errors.push('Enter a valid two-letter state code, such as GA.');
    const url = URL.parse(school.url);
    if (!url || !['http:', 'https:'].includes(url.protocol)) {
      errors.push('Enter an admissions link starting with https:// or http://.');
    }
    if (errors.length) return { school, errors };

    school.id = randomUUID();
    writeSchools([...readSchools(), school]);
    return { school, errors };
  }

  /** Writes the complete directory after a successful validation. */
  function writeSchools(schools) {
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    const temporaryFile = `${dataFile}.tmp`;
    fs.writeFileSync(temporaryFile, JSON.stringify(schools, null, 2));
    fs.renameSync(temporaryFile, dataFile);
  }

  /** Saves an application's status and notes for an existing school. */
  function updateApplication(id, input) {
    const schools = readSchools();
    const index = schools.findIndex((school) => school.id === id);
    if (index === -1) return undefined;

    const school = schools[index];
    const { status, notes } = input;
    const errors = [];

    if (!applicationStatuses.includes(status)) {
      errors.push('Choose a valid application status.');
    }
    if (typeof notes !== 'string' || notes.length > 2000) {
      errors.push('Enter application notes of up to 2,000 characters.');
    }
    if (errors.length) return { school, errors };

    const updatedSchool = { ...school, status, notes };
    schools[index] = updatedSchool;
    writeSchools(schools);
    return { school: updatedSchool, errors };
  }

    /** Returns the schools and applications marked as favorites. */
  function listFavorites() {
    const schools = readSchools();
    return {
      favoriteSchools: schools.filter((school) => school.favoriteSchool),
      favoriteApplications: schools.filter((school) => school.favoriteApplication)
    };
  }

  /** Saves one favorite preference for the specified school or application. */
  function setFavorite(id, type, saved) {
    if (!['school', 'application'].includes(type) || !['true', 'false'].includes(saved)) {
      return { error: 'invalid' };
    }

    const schools = readSchools();
    const index = schools.findIndex((school) => school.id === id);
    if (index === -1) return { error: 'not-found' };

    const field = type === 'school' ? 'favoriteSchool' : 'favoriteApplication';
    schools[index] = { ...schools[index], [field]: saved === 'true' };
    writeSchools(schools);
    return { school: schools[index] };
  }

  return { searchSchools, findSchool, addSchool, updateApplication, listFavorites, setFavorite };
}

module.exports = { createSchoolDirectory, applicationStatuses };