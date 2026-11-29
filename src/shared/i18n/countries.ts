/**
 * Countries by id: ISO 3166-1 alpha-2 code and ISO 4217 currency.
 *
 * Generated from the `INSERT INTO countries` seed in
 * komerza-api/db/migrations/20241217183207_cities.sql (columns `id`, `iso2`, `currency`).
 * The ids are fixed by that seed and `units.country_id` points to them. The device has no
 * countries table, so this static copy is used to format money with the unit's currency.
 * If a country is added to the seed, add it here too (unknown ids fall back to COP / es-CO).
 */
export type CountryInfo = {
  iso2: string;
  currency: string;
};

export const COUNTRIES: Readonly<Record<number, CountryInfo>> = {
  8: { iso2: "AI", currency: "XCD" }, // Anguilla
  10: { iso2: "AG", currency: "XCD" }, // Antigua and Barbuda
  11: { iso2: "AR", currency: "ARS" }, // Argentina
  13: { iso2: "AW", currency: "AWG" }, // Aruba
  19: { iso2: "BB", currency: "BBD" }, // Barbados
  22: { iso2: "BZ", currency: "BZD" }, // Belize
  24: { iso2: "BM", currency: "BMD" }, // Bermuda
  26: { iso2: "BO", currency: "BOB" }, // Bolivia
  27: { iso2: "BQ", currency: "USD" }, // Bonaire, Sint Eustatius and Saba
  31: { iso2: "BR", currency: "BRL" }, // Brazil
  39: { iso2: "CA", currency: "CAD" }, // Canada
  41: { iso2: "KY", currency: "KYD" }, // Cayman Islands
  44: { iso2: "CL", currency: "CLP" }, // Chile
  48: { iso2: "CO", currency: "COP" }, // Colombia
  52: { iso2: "CR", currency: "CRC" }, // Costa Rica
  55: { iso2: "CU", currency: "CUP" }, // Cuba
  56: { iso2: "CW", currency: "ANG" }, // Curaçao
  62: { iso2: "DM", currency: "XCD" }, // Dominica
  63: { iso2: "DO", currency: "DOP" }, // Dominican Republic
  64: { iso2: "EC", currency: "USD" }, // Ecuador
  66: { iso2: "SV", currency: "USD" }, // El Salvador
  72: { iso2: "FK", currency: "FKP" }, // Falkland Islands
  77: { iso2: "GF", currency: "EUR" }, // French Guiana
  86: { iso2: "GL", currency: "DKK" }, // Greenland
  87: { iso2: "GD", currency: "XCD" }, // Grenada
  88: { iso2: "GP", currency: "EUR" }, // Guadeloupe
  90: { iso2: "GT", currency: "GTQ" }, // Guatemala
  94: { iso2: "GY", currency: "GYD" }, // Guyana
  95: { iso2: "HT", currency: "HTG" }, // Haiti
  97: { iso2: "HN", currency: "HNL" }, // Honduras
  108: { iso2: "JM", currency: "JMD" }, // Jamaica
  136: { iso2: "MQ", currency: "EUR" }, // Martinique
  140: { iso2: "MX", currency: "MXN" }, // Mexico
  146: { iso2: "MS", currency: "XCD" }, // Montserrat
  156: { iso2: "NI", currency: "NIO" }, // Nicaragua
  169: { iso2: "PA", currency: "PAB" }, // Panama
  171: { iso2: "PY", currency: "PYG" }, // Paraguay
  172: { iso2: "PE", currency: "PEN" }, // Peru
  177: { iso2: "PR", currency: "USD" }, // Puerto Rico
  184: { iso2: "KN", currency: "XCD" }, // Saint Kitts and Nevis
  185: { iso2: "LC", currency: "XCD" }, // Saint Lucia
  186: { iso2: "PM", currency: "EUR" }, // Saint Pierre and Miquelon
  187: { iso2: "VC", currency: "XCD" }, // Saint Vincent and the Grenadines
  188: { iso2: "BL", currency: "EUR" }, // Saint-Barthelemy
  189: { iso2: "MF", currency: "EUR" }, // Saint-Martin (French part)
  199: { iso2: "SX", currency: "ANG" }, // Sint Maarten (Dutch part)
  205: { iso2: "GS", currency: "GBP" }, // South Georgia
  211: { iso2: "SR", currency: "SRD" }, // Suriname
  220: { iso2: "BS", currency: "BSD" }, // The Bahamas
  226: { iso2: "TT", currency: "TTD" }, // Trinidad and Tobago
  230: { iso2: "TC", currency: "USD" }, // Turks and Caicos Islands
  236: { iso2: "US", currency: "USD" }, // United States
  237: { iso2: "UM", currency: "USD" }, // United States Minor Outlying Islands
  238: { iso2: "UY", currency: "UYU" }, // Uruguay
  242: { iso2: "VE", currency: "VES" }, // Venezuela
  244: { iso2: "VG", currency: "USD" }, // Virgin Islands (British)
  245: { iso2: "VI", currency: "USD" }, // Virgin Islands (US)
};
