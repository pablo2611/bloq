import photos from '../data/photos.json'
export function photo(id: string) {
  const key = id.toLowerCase() as keyof typeof photos
  return photos[key] ? { src: `/nasa/${key}.webp`, source: photos[key] } : null
}
export const references = {
  'Astronomy Engine': 'https://github.com/cosinekitty/astronomy',
  'Funciones y marcos': 'https://github.com/cosinekitty/astronomy/tree/master/source/js',
  Horizons: 'https://ssd.jpl.nasa.gov/horizons/',
  'Vectores JPL': 'https://ssd-api.jpl.nasa.gov/doc/horizons.html',
  'Parámetros físicos': 'https://ssd.jpl.nasa.gov/planets/phys_par.html',
  'Elementos J2000': 'https://ssd.jpl.nasa.gov/planets/approx_pos.html',
  Satélites: 'https://ssd.jpl.nasa.gov/sats/phys_par/',
  'Órbitas de satélites': 'https://ssd.jpl.nasa.gov/sats/elem/',
  NAIF: 'https://naif.jpl.nasa.gov/naif/',
  'Polos · PCK11': 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc',
  'IAU · rotación': 'https://doi.org/10.1007/s10569-017-9805-5',
  'Elementos menores': 'https://ssd.jpl.nasa.gov/sb/elem_tables.html',
  SBDB: 'https://ssd-api.jpl.nasa.gov/doc/sbdb.html',
  CAD: 'https://ssd-api.jpl.nasa.gov/doc/cad.html',
  'NASA Science': 'https://science.nasa.gov/solar-system/',
  Temperaturas: 'https://science.nasa.gov/solar-system/temperatures-across-our-solar-system/',
  'NASA Images': 'https://images.nasa.gov/',
}
