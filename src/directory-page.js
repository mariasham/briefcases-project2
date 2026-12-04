const pageSize = 24;

/** Filters, sorts, and paginates the school catalog for the directory. */
function directoryPage(allSchools, params) {
  const query = typeof params.q === 'string' ? params.q.trim() : '';
  const term = query.toLowerCase();
  const stateOptions = [...new Set(allSchools.map((school) => school.state))].sort();
  const state = stateOptions.includes(params.state) ? params.state : '';
  const sort = params.sort === 'za' ? 'za' : 'az';
  const sortDirection = sort === 'az' ? 1 : -1;

  const matches = allSchools
    .filter((school) => {
      const matchesState = !state || school.state === state;
      const matchesSearch = [school.name, school.city, school.state]
        .some((value) => value.toLowerCase().includes(term));

      return matchesState && matchesSearch;
    })
    .sort((left, right) => sortDirection * left.name.localeCompare(right.name));

  const added = matches.find((school) => school.id === params.added);
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const requestedPage = typeof params.page === 'string' ? Number(params.page) : 1;
  const page = Number.isSafeInteger(requestedPage)
    ? Math.min(Math.max(1, requestedPage), pageCount)
    : 1;
  const offset = (page - 1) * pageSize;

  function pageUrl(number) {
    const search = new URLSearchParams({ page: String(number) });
    if (query) search.set('q', query);
    if (state) search.set('state', state);
    if (sort !== 'az') search.set('sort', sort);

    return '/?' + search.toString() + '#results';
  }

  return {
    query,
    state,
    stateOptions,
    sort,
    page,
    pageCount,
    added,
    total: allSchools.length,
    matchCount: matches.length,
    schools: matches.slice(offset, offset + pageSize),
    previous: page > 1 ? pageUrl(page - 1) : null,
    next: page < pageCount ? pageUrl(page + 1) : null
  };
}

module.exports = { directoryPage };