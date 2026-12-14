import type es from '../es/ui'
import type { CatalogType } from '../types'

const ui = {
  ui: {
    cancel: 'Cancel',
    close: 'Close',
    search: 'Search…',
    clearSearch: 'Clear the search',
    loading: 'Loading…',
    retry: 'Retry',
    never: 'Never',
    filters: 'Filters',
    filtersCount: 'Filters ({count})',
    showResults: 'Show results',
    clearFilters: 'Clear filters',
    clearSearchAndFilters: 'Clear search and filters'
  }
} satisfies CatalogType<typeof es>

export default ui
