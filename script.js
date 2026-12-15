"use strict";

const GEOCODING_API_URL = "https://geocoding-api.open-meteo.com/v1/search";
const NOMINATIM_API_URL = "https://nominatim.openstreetmap.org/search";
const NOMINATIM_REVERSE_URL = "https://nominatim.openstreetmap.org/reverse";
const FORECAST_API_URL = "https://api.open-meteo.com/v1/forecast";

// DOM elementləri
const tabSearch = document.getElementById("tab-search");
const tabBrowse = document.getElementById("tab-browse");
const panelSearch = document.getElementById("panel-search");
const panelBrowse = document.getElementById("panel-browse");

const searchForm = document.getElementById("search-form");
const locationInput = document.getElementById("location-input");
const searchButton = document.getElementById("search-button");
const geolocateBtn = document.getElementById("geolocate-btn");
const searchResultsWrap = document.getElementById("search-results-wrap");
const searchResultsCount = document.getElementById("search-results-count");
const searchResultsList = document.getElementById("search-results-list");

const browseBackBtn = document.getElementById("browse-back-btn");
const browseBreadcrumb = document.getElementById("browse-breadcrumb");
const browseFilterInput = document.getElementById("browse-filter-input");
const browseStageTitle = document.getElementById("browse-stage-title");
const browseStageCount = document.getElementById("browse-stage-count");
const browseList = document.getElementById("browse-list");
const quickCityButtons = document.querySelectorAll(".quick-city-btn");

const statusBanner = document.getElementById("status-banner");
const statusSpinner = document.getElementById("status-spinner");
const statusMessage = document.getElementById("status-message");

const weatherContent = document.getElementById("weather-content");
const currentWeatherCard = document.querySelector(".current-weather-card");
const currentLocationName = document.getElementById("current-location-name");
const currentLocationMeta = document.getElementById("current-location-meta");
const currentUpdateTime = document.getElementById("current-update-time");
const refreshWeatherBtn = document.getElementById("refresh-weather-btn");
const currentIcon = document.getElementById("current-icon");
const currentTemp = document.getElementById("current-temp");
const currentCondition = document.getElementById("current-condition");
const currentMinMax = document.getElementById("current-minmax");

const metricApparent = document.getElementById("metric-apparent");
const metricHumidity = document.getElementById("metric-humidity");
const metricWind = document.getElementById("metric-wind");
const metricPrecipitation = document.getElementById("metric-precipitation");
const metricPressure = document.getElementById("metric-pressure");
const metricCloud = document.getElementById("metric-cloud");
const metricUv = document.getElementById("metric-uv");
const metricSun = document.getElementById("metric-sun");

const hourlyList = document.getElementById("hourly-list");
const dailyList = document.getElementById("daily-list");

// Tətbiq vəziyyəti
const LAST_LOCATION_STORAGE_KEY = "hava_last_location";
let activeController = null;
let requestCounter = 0;
let selectedLocationId = null;
let currentSelectedLocation = null;
let hasRenderedWeather = false;

// API-dən gələn bütün etibarlı Azərbaycan məkanlarını id üzrə saxlayır (statik uydurma siyahı yoxdur)
const apiLocationsMap = new Map();
let regionsLoadedFromApi = false;
let regionsLoadPromise = null;
let browseNavigationToken = 0;
let browsePath = []; // Seçilmiş inzibati səviyyələr: [admin1, admin2, admin3, admin4]

// Open-Meteo Geocoding API prefiks axtarışı üçün ən azı 3 simvol tələb edir
const REGION_SEED_PREFIXES = [
  "bak", "gan", "sum", "lan", "len", "sek", "sha", "min", "sir", "nax",
  "qub", "xac", "kha", "cel", "jal", "mas", "ast", "sab", "kur", "yev",
  "bar", "agd", "fuz", "sus", "shu", "lac", "qaz", "tov", "sam", "zaq",
  "qab", "gab", "ism", "bal", "bey", "imi", "sal", "nef", "hac", "gob",
  "abs", "siy", "xiz", "ler", "yar", "bil", "uca", "zer", "ter", "kal",
  "qus", "ogu"
];

const WMO_WEATHER_MAP = {
  0: { label: "Açıq səma", icon: "clear" },
  1: { label: "Əsasən açıq", icon: "partly-cloudy" },
  2: { label: "Dəyişkən buludlu", icon: "partly-cloudy" },
  3: { label: "Buludlu", icon: "cloudy" },
  45: { label: "Duman", icon: "fog" },
  48: { label: "Qırovlu duman", icon: "fog" },
  51: { label: "Yüngül çiskin", icon: "drizzle" },
  53: { label: "Orta çiskin", icon: "drizzle" },
  55: { label: "Güclü çiskin", icon: "drizzle" },
  56: { label: "Yüngül buzlu çiskin", icon: "drizzle" },
  57: { label: "Güclü buzlu çiskin", icon: "drizzle" },
  61: { label: "Yüngül yağış", icon: "rain" },
  63: { label: "Orta yağış", icon: "rain" },
  65: { label: "Güclü yağış", icon: "rain" },
  66: { label: "Yüngül buzlu yağış", icon: "rain" },
  67: { label: "Güclü buzlu yağış", icon: "rain" },
  71: { label: "Yüngül qar", icon: "snow" },
  73: { label: "Orta qar", icon: "snow" },
  75: { label: "Güclü qar", icon: "snow" },
  77: { label: "Qar dənəcikləri", icon: "snow" },
  80: { label: "Yüngül leysan", icon: "rain" },
  81: { label: "Orta leysan", icon: "rain" },
  82: { label: "Güclü leysan", icon: "rain" },
  85: { label: "Yüngül qar leysanı", icon: "snow" },
  86: { label: "Güclü qar leysanı", icon: "snow" },
  95: { label: "Göy gurultulu leysan", icon: "thunderstorm" },
  96: { label: "Yüngül dolu ilə tufan", icon: "thunderstorm" },
  99: { label: "Güclü dolu ilə tufan", icon: "thunderstorm" }
};

function getWeatherInfo(code) {
  if (typeof code === "number" && Object.prototype.hasOwnProperty.call(WMO_WEATHER_MAP, code)) {
    return WMO_WEATHER_MAP[code];
  }
  return { label: "Hava məlumatı", icon: "unknown" };
}

function createWeatherIcon(iconType, isDay = 1) {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("weather-svg");

  const addEl = (tag, attrs) => {
    const el = document.createElementNS(svgNS, tag);
    for (const [key, val] of Object.entries(attrs)) {
      el.setAttribute(key, String(val));
    }
    svg.appendChild(el);
  };

  if (iconType === "clear") {
    if (isDay === 0) {
      addEl("path", { d: "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" });
    } else {
      addEl("circle", { cx: 12, cy: 12, r: 4 });
      addEl("path", { d: "M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" });
    }
  } else if (iconType === "partly-cloudy") {
    if (isDay === 0) {
      addEl("path", { d: "M13.5 3.5a5.2 5.2 0 0 0 5.8 6.9A5.5 5.5 0 0 1 13.5 3.5z" });
    } else {
      addEl("path", { d: "M12 3v1.5M5.6 5.6l1.1 1.1M3 12h1.5M18.4 5.6l-1.1 1.1" });
      addEl("circle", { cx: 11, cy: 10, r: 3 });
    }
    addEl("path", { d: "M8 19h8.5a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 7.2 11.5 3.75 3.75 0 0 0 8 19z", fill: "currentColor", "fill-opacity": "0.18" });
  } else if (iconType === "cloudy") {
    addEl("path", { d: "M6.5 19h10.5a4 4 0 0 0 .6-7.95 5.5 5.5 0 0 0-10.7-1.2A4.2 4.2 0 0 0 6.5 19z" });
  } else if (iconType === "fog") {
    addEl("path", { d: "M4 10h16M3 14h18M5 18h14M6 6h12" });
  } else if (iconType === "drizzle") {
    addEl("path", { d: "M6.5 15h10.5a3.8 3.8 0 0 0 .5-7.55 5.2 5.2 0 0 0-10.1-1.1A4 4 0 0 0 6.5 15z" });
    addEl("path", { d: "M8 18.5v1.5M12 18.5v1.5M16 18.5v1.5" });
  } else if (iconType === "rain") {
    addEl("path", { d: "M6.5 15h10.5a3.8 3.8 0 0 0 .5-7.55 5.2 5.2 0 0 0-10.1-1.1A4 4 0 0 0 6.5 15z" });
    addEl("path", { d: "M8.5 17.5l-1 3.5M12.5 17.5l-1 3.5M16.5 17.5l-1 3.5" });
  } else if (iconType === "snow") {
    addEl("path", { d: "M6.5 15h10.5a3.8 3.8 0 0 0 .5-7.55 5.2 5.2 0 0 0-10.1-1.1A4 4 0 0 0 6.5 15z" });
    addEl("circle", { cx: 8.5, cy: 19, r: 0.8, fill: "currentColor" });
    addEl("circle", { cx: 12.5, cy: 19, r: 0.8, fill: "currentColor" });
    addEl("circle", { cx: 16.5, cy: 19, r: 0.8, fill: "currentColor" });
  } else if (iconType === "thunderstorm") {
    addEl("path", { d: "M6.5 15h10.5a3.8 3.8 0 0 0 .5-7.55 5.2 5.2 0 0 0-10.1-1.1A4 4 0 0 0 6.5 15z" });
    addEl("path", { d: "M13 15l-2.5 4h3l-2 3.5" });
  } else {
    addEl("circle", { cx: 12, cy: 12, r: 8 });
    addEl("path", { d: "M12 8v4M12 16h.01" });
  }

  return svg;
}

function setStatus(type, message, isLoading = false) {
  if (!message) {
    statusBanner.className = "status-banner hidden";
    statusSpinner.classList.add("hidden");
    statusMessage.textContent = "";
    return;
  }

  statusBanner.className = `status-banner status-${type}`;
  statusMessage.textContent = message;
  if (isLoading) {
    statusSpinner.classList.remove("hidden");
  } else {
    statusSpinner.classList.add("hidden");
  }
}

function setFormBusy(isBusy) {
  searchButton.disabled = isBusy;
  if (geolocateBtn) {
    geolocateBtn.disabled = isBusy;
  }
}

/**
 * Azərbaycan hərflərinin müxtəlif yazılışlarını nəzərə alaraq axtarış variantları yaradır.
 */
function buildQueryVariants(rawQuery) {
  const trimmed = rawQuery.trim();
  const variants = [trimmed];

  const asciiMap = {
    "ə": "e", "Ə": "E",
    "ı": "i", "I": "I",
    "İ": "I",
    "ö": "o", "Ö": "O",
    "ü": "u", "Ü": "U",
    "ş": "s", "Ş": "S",
    "ç": "c", "Ç": "C",
    "ğ": "g", "Ğ": "G"
  };

  const digraphMap = {
    "ə": "e", "Ə": "E",
    "ı": "i", "I": "I",
    "İ": "I",
    "ö": "o", "Ö": "O",
    "ü": "u", "Ü": "U",
    "ş": "sh", "Ş": "Sh",
    "ç": "ch", "Ç": "Ch",
    "ğ": "gh", "Ğ": "Gh"
  };

  const enAltMap = {
    "ə": "a", "Ə": "A",
    "ı": "i", "I": "I",
    "İ": "I",
    "ö": "o", "Ö": "O",
    "ü": "u", "Ü": "U",
    "ş": "sh", "Ş": "Sh",
    "ç": "ch", "Ç": "Ch",
    "ğ": "gh", "Ğ": "Gh",
    "x": "kh", "X": "Kh"
  };

  const applyMap = (text, map) =>
    text
      .split("")
      .map((ch) => (Object.prototype.hasOwnProperty.call(map, ch) ? map[ch] : ch))
      .join("");

  for (const map of [asciiMap, digraphMap, enAltMap]) {
    const candidate = applyMap(trimmed, map);
    if (!variants.includes(candidate)) {
      variants.push(candidate);
    }
  }

  return variants;
}

/**
 * API nəticəsinin etibarlı Azərbaycan məkanı olduğunu yoxlayır və keşə əlavə edir.
 */
function isValidLocation(item) {
  return (
    item &&
    typeof item.name === "string" &&
    item.name.trim() !== "" &&
    typeof item.latitude === "number" &&
    typeof item.longitude === "number"
  );
}

function isValidAzerbaijanLocation(item) {
  return isValidLocation(item) && item.country_code === "AZ";
}

const AZ_PLACE_NAME_MAP = {
  "baku": "Bakı",
  "baki": "Bakı",
  "ganja": "Gəncə",
  "gence": "Gəncə",
  "sumqayit": "Sumqayıt",
  "sumgayit": "Sumqayıt",
  "mingachevir": "Mingəçevir",
  "shirvan": "Şirvan",
  "khankendi": "Xankəndi",
  "yevlakh": "Yevlax",
  "lankaran": "Lənkəran",
  "shaki": "Şəki",
  "sheki": "Şəki",
  "saki": "Şəki",
  "nakhchivan": "Naxçıvan",
  "naxcivan": "Naxçıvan",
  "khachmaz": "Xaçmaz",
  "khizi": "Xızı",
  "siazan": "Siyəzən",
  "siyazan": "Siyəzən",
  "shabran": "Şabran",
  "qabala": "Qəbələ",
  "gabala": "Qəbələ",
  "oghuz": "Oğuz",
  "qakh": "Qax",
  "qazakh": "Qazax",
  "aghstafa": "Ağstafa",
  "agstafa": "Ağstafa",
  "agsu": "Ağsu",
  "aghsu": "Ağsu",
  "shamkir": "Şəmkir",
  "gadabay": "Gədəbəy",
  "dashkasan": "Daşkəsən",
  "goygol": "Göygöl",
  "goranboy": "Goranboy",
  "samukh": "Samux",
  "barda": "Bərdə",
  "tartar": "Tərtər",
  "aghdam": "Ağdam",
  "agdam": "Ağdam",
  "aghjabadi": "Ağcabədi",
  "agjabadi": "Ağcabədi",
  "aghdash": "Ağdaş",
  "agdash": "Ağdaş",
  "goychay": "Göyçay",
  "ujar": "Ucar",
  "zardab": "Zərdab",
  "kurdamir": "Kürdəmir",
  "ismayilli": "İsmayıllı",
  "shamakhi": "Şamaxı",
  "gobustan": "Qobustan",
  "hajigabul": "Hacıqabul",
  "saatly": "Saatlı",
  "imishli": "İmişli",
  "beylagan": "Beyləqan",
  "fuzuli": "Füzuli",
  "fizuli": "Füzuli",
  "jabrayil": "Cəbrayıl",
  "zangilan": "Zəngilan",
  "qubadli": "Qubadlı",
  "lachin": "Laçın",
  "kalbajar": "Kəlbəcər",
  "khojali": "Xocalı",
  "khojavend": "Xocavənd",
  "shusha": "Şuşa",
  "bilasuvar": "Biləsuvar",
  "jalilabad": "Cəlilabad",
  "masalli": "Masallı",
  "lerik": "Lerik",
  "yardimli": "Yardımlı",
  "astara": "Astara",
  "neftchala": "Neftçala",
  "salyan": "Salyan",
  "sabirabad": "Sabirabad",
  "tovuz": "Tovuz",
  "zaqatala": "Zaqatala",
  "balakan": "Balakən",
  "quba": "Quba",
  "qusar": "Qusar",
  "absheron": "Abşeron",
  "khirdalan": "Xırdalan",
  "mardakan": "Mərdəkan",
  "shuvalan": "Şüvəlan",
  "mashtaga": "Maştağa",
  "garachukhur": "Qaraçuxur",
  "qarachukhur": "Qaraçuxur",
  "bakinskiy arkhipelag": "Bakı arxipelaqı"
};

function localizeAzPlaceName(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";

  const lowerEn = trimmed.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(AZ_PLACE_NAME_MAP, lowerEn)) {
    return AZ_PLACE_NAME_MAP[lowerEn];
  }

  const lowerAz = trimmed.toLocaleLowerCase("az");
  if (Object.prototype.hasOwnProperty.call(AZ_PLACE_NAME_MAP, lowerAz)) {
    return AZ_PLACE_NAME_MAP[lowerAz];
  }
  return trimmed;
}

// API-dən gələn ingiliscə/qarışıq inzibati adları düzgün Azərbaycan dilinə çevirir
const AZ_ADMIN_NAME_MAP = {
  "baku": "Bakı şəhəri",
  "baku city": "Bakı şəhəri",
  "baki": "Bakı şəhəri",
  "ganja": "Gəncə şəhəri",
  "ganja city": "Gəncə şəhəri",
  "gence": "Gəncə şəhəri",
  "sumqayit": "Sumqayıt şəhəri",
  "sumqayit city": "Sumqayıt şəhəri",
  "sumgayit": "Sumqayıt şəhəri",
  "sumgayit city": "Sumqayıt şəhəri",
  "mingachevir": "Mingəçevir şəhəri",
  "mingachevir city": "Mingəçevir şəhəri",
  "mingəçevir şəhəri": "Mingəçevir şəhəri",
  "shirvan": "Şirvan şəhəri",
  "shirvan city": "Şirvan şəhəri",
  "şirvan": "Şirvan şəhəri",
  "khankendi": "Xankəndi şəhəri",
  "xankəndi şəhəri": "Xankəndi şəhəri",
  "yevlakh": "Yevlax şəhəri",
  "yevlax şəhəri": "Yevlax şəhəri",
  "yevlakh rayon": "Yevlax rayonu",
  "absheron rayon": "Abşeron rayonu",
  "aghdash rayon": "Ağdaş rayonu",
  "agjabadi rayon": "Ağcabədi rayonu",
  "aghjabadi rayon": "Ağcabədi rayonu",
  "aghstafa rayon": "Ağstafa rayonu",
  "agdam rayon": "Ağdam rayonu",
  "ağdam rayonu": "Ağdam rayonu",
  "agsu rayon": "Ağsu rayonu",
  "aghsu rayon": "Ağsu rayonu",
  "astara rayon": "Astara rayonu",
  "balakan rayon": "Balakən rayonu",
  "barda rayon": "Bərdə rayonu",
  "bərdə rayonu": "Bərdə rayonu",
  "beylagan rayon": "Beyləqan rayonu",
  "bilasuvar rayon": "Biləsuvar rayonu",
  "dashkasan rayon": "Daşkəsən rayonu",
  "fuzuli rayon": "Füzuli rayonu",
  "füzuli rayonu": "Füzuli rayonu",
  "gadabay rayon": "Gədəbəy rayonu",
  "gobustan rayon": "Qobustan rayonu",
  "goranboy rayon": "Goranboy rayonu",
  "goychay rayon": "Göyçay rayonu",
  "goygol rayon": "Göygöl rayonu",
  "göygöl rayon": "Göygöl rayonu",
  "hajigabul rayon": "Hacıqabul rayonu",
  "imishli rayon": "İmişli rayonu",
  "ismayilli rayon": "İsmayıllı rayonu",
  "jabrayil": "Cəbrayıl rayonu",
  "cəbrayıl": "Cəbrayıl rayonu",
  "jalilabad rayon": "Cəlilabad rayonu",
  "kalbajar": "Kəlbəcər rayonu",
  "kəlbəcər": "Kəlbəcər rayonu",
  "khachmaz rayon": "Xaçmaz rayonu",
  "khizi rayon": "Xızı rayonu",
  "khojali rayon": "Xocalı rayonu",
  "xocalı rayonu": "Xocalı rayonu",
  "khojavend rayon": "Xocavənd rayonu",
  "xocavənd rayonu": "Xocavənd rayonu",
  "kurdamir rayon": "Kürdəmir rayonu",
  "lachin rayon": "Laçın rayonu",
  "laçın rayonu": "Laçın rayonu",
  "lankaran": "Lənkəran şəhəri",
  "lankaran city": "Lənkəran şəhəri",
  "lankaran rayon": "Lənkəran rayonu",
  "lerik rayon": "Lerik rayonu",
  "masalli rayon": "Masallı rayonu",
  "nakhchivan": "Naxçıvan Muxtar Respublikası",
  "nakhchivan city": "Naxçıvan şəhəri",
  "nakhchivan autonomous republic": "Naxçıvan Muxtar Respublikası",
  "neftchala rayon": "Neftçala rayonu",
  "oghuz rayon": "Oğuz rayonu",
  "qabala rayon": "Qəbələ rayonu",
  "qakh rayon": "Qax rayonu",
  "qazakh rayon": "Qazax rayonu",
  "quba rayon": "Quba rayonu",
  "qubadli rayon": "Qubadlı rayonu",
  "qusar rayon": "Qusar rayonu",
  "saatly rayon": "Saatlı rayonu",
  "sabirabad rayon": "Sabirabad rayonu",
  "salyan rayon": "Salyan rayonu",
  "samukh rayon": "Samux rayonu",
  "shabran rayon": "Şabran rayonu",
  "shaki": "Şəki şəhəri",
  "shaki rayon": "Şəki rayonu",
  "şəki": "Şəki şəhəri",
  "shamakhi rayon": "Şamaxı rayonu",
  "shamkir rayon": "Şəmkir rayonu",
  "shusha": "Şuşa rayonu",
  "şuşa": "Şuşa rayonu",
  "siazan rayon": "Siyəzən rayonu",
  "tartar rayon": "Tərtər rayonu",
  "tovuz rayon": "Tovuz rayonu",
  "ujar rayon": "Ucar rayonu",
  "yardimli rayon": "Yardımlı rayonu",
  "zaqatala rayon": "Zaqatala rayonu",
  "zangilan rayon": "Zəngilan rayonu",
  "zardab": "Zərdab rayonu",
  "zərdab": "Zərdab rayonu"
};

function localizeAzAdminName(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";

  const lowerEn = trimmed.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(AZ_ADMIN_NAME_MAP, lowerEn)) {
    return AZ_ADMIN_NAME_MAP[lowerEn];
  }

  const lowerAz = trimmed.toLocaleLowerCase("az");
  if (Object.prototype.hasOwnProperty.call(AZ_ADMIN_NAME_MAP, lowerAz)) {
    return AZ_ADMIN_NAME_MAP[lowerAz];
  }

  return trimmed
    .replace(/\s+Rayonu$/i, " rayonu")
    .replace(/\s+Rayon$/i, " rayonu")
    .replace(/\s+Şəhəri$/i, " şəhəri")
    .replace(/\s+City$/i, " şəhəri");
}

function normalizeNameForMatch(name) {
  if (typeof name !== "string") return "";
  return name
    .replace(/İ/g, "i")
    .replace(/I/g, "i")
    .toLowerCase()
    .replace(/[ə]/g, "e")
    .replace(/[ı]/g, "i")
    .replace(/[ö]/g, "o")
    .replace(/[ü]/g, "u")
    .replace(/[ş]/g, "s")
    .replace(/[ç]/g, "c")
    .replace(/[ğ]/g, "g")
    .replace(/(^|\s)(seheri|rayonu|qesebesi|kendi|inzibati\s+erazisi|muxtar\s+respublikasi|city|rayon|district)(?=\s|$)/g, " ")
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

function hasAzerbaijaniLetters(text) {
  return /[əıöüçşğƏIİÖÜÇŞĞ]/.test(text || "");
}

function localizeLocationFields(loc) {
  const isAz = !loc.country_code || loc.country_code === "AZ";
  return {
    ...loc,
    name: localizeAzPlaceName(loc.name),
    country: isAz ? "Azərbaycan" : (loc.country || ""),
    admin1: localizeAzAdminName(loc.admin1),
    admin2: localizeAzAdminName(loc.admin2),
    admin3: localizeAzAdminName(loc.admin3),
    admin4: localizeAzAdminName(loc.admin4)
  };
}

function isSamePlace(a, b) {
  if (!a || !b) return false;
  if (a.id != null && b.id != null && String(a.id) === String(b.id)) {
    return true;
  }

  const latDiff = Math.abs(a.latitude - b.latitude);
  const lonDiff = Math.abs(a.longitude - b.longitude);
  const nameA = normalizeNameForMatch(a.name);
  const nameB = normalizeNameForMatch(b.name);

  if (
    Boolean(nameA && nameB) &&
    latDiff < 0.008 &&
    lonDiff < 0.008 &&
    (nameA === nameB || nameA.includes(nameB) || nameB.includes(nameA))
  ) {
    return true;
  }

  if (nameA && nameA === nameB && latDiff < 0.08 && lonDiff < 0.08) {
    return true;
  }

  return false;
}

function pickPreferredLocation(existing, incoming) {
  const existingScore =
    (hasAzerbaijaniLetters(existing.name) ? 4 : 0) +
    (existing.source !== "OpenStreetMap" ? 2 : 0) +
    [existing.admin1, existing.admin2, existing.admin3, existing.admin4].filter(Boolean).length;

  const incomingScore =
    (hasAzerbaijaniLetters(incoming.name) ? 4 : 0) +
    (incoming.source !== "OpenStreetMap" ? 2 : 0) +
    [incoming.admin1, incoming.admin2, incoming.admin3, incoming.admin4].filter(Boolean).length;

  const primary = incomingScore > existingScore ? incoming : existing;
  const secondary = primary === incoming ? existing : incoming;

  return {
    ...primary,
    admin1: primary.admin1 || secondary.admin1 || "",
    admin2: primary.admin2 || secondary.admin2 || "",
    admin3: primary.admin3 || secondary.admin3 || "",
    admin4: primary.admin4 || secondary.admin4 || ""
  };
}

function storeApiLocations(items) {
  items.forEach((rawLoc) => {
    if (!isValidAzerbaijanLocation(rawLoc)) return;
    const loc = localizeLocationFields(rawLoc);
    const key = loc.id != null ? String(loc.id) : `${loc.name}_${loc.latitude}_${loc.longitude}`;

    let matchedKey = null;
    for (const [existingKey, existingLoc] of apiLocationsMap.entries()) {
      if (isSamePlace(existingLoc, loc)) {
        matchedKey = existingKey;
        break;
      }
    }

    if (matchedKey) {
      const merged = pickPreferredLocation(apiLocationsMap.get(matchedKey), loc);
      apiLocationsMap.set(matchedKey, merged);
    } else {
      apiLocationsMap.set(key, loc);
    }
  });
}

/**
 * Open-Meteo Geocoding API sorğusu (countryCode=AZ, language=az).
 */
async function fetchGeocoding(query, signal, count = 20) {
  const params = new URLSearchParams({
    name: query,
    count: String(count),
    language: "az",
    countryCode: "AZ",
    format: "json"
  });

  const url = `${GEOCODING_API_URL}?${params.toString()}`;
  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error(`Geocoding HTTP xətası: ${response.status}`);
  }

  const data = await response.json();
  if (!Array.isArray(data.results)) {
    return [];
  }

  const valid = data.results
    .filter(isValidAzerbaijanLocation)
    .map(localizeLocationFields);
  storeApiLocations(valid);
  return valid;
}

/**
 * OpenStreetMap Nominatim nəticəsini vahid məkan formatına çevirir.
 */
function normalizeNominatimLocation(item) {
  if (!item || !item.address || item.address.country_code !== "az") {
    return null;
  }

  // Yalnız yaşayış məntəqələri və inzibati əraziləri saxla (bina/küçə təkrarlarını çıxar)
  const allowedClasses = new Set(["place", "boundary", "aeroway"]);
  if (item.class && !allowedClasses.has(item.class)) {
    return null;
  }

  const lat = Number(item.lat);
  const lon = Number(item.lon);
  const addr = item.address;
  const rawName =
    item.name ||
    addr.village ||
    addr.town ||
    addr.suburb ||
    addr.hamlet ||
    addr.neighbourhood ||
    addr.quarter ||
    addr.city ||
    addr.county ||
    "";
  const name = rawName.trim();

  if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }

  const admin1 = localizeAzAdminName(addr.state || addr.region || "");
  const admin2 = localizeAzAdminName(addr.county || addr.district || addr.state_district || "");
  const admin3 = localizeAzAdminName(addr.city || addr.town || addr.municipality || "");
  const admin4 = localizeAzAdminName(addr.village || addr.suburb || addr.hamlet || addr.neighbourhood || addr.quarter || "");

  const normName = normalizeNameForMatch(name);

  return {
    id: `osm_${item.place_id}`,
    name,
    latitude: lat,
    longitude: lon,
    country_code: "AZ",
    country: "Azərbaycan",
    admin1: admin1 && normalizeNameForMatch(admin1) !== normName ? admin1 : (admin3 && normalizeNameForMatch(admin3) !== normName ? admin3 : ""),
    admin2: admin2 && normalizeNameForMatch(admin2) !== normName && admin2 !== admin1 ? admin2 : "",
    admin3: admin3 && normalizeNameForMatch(admin3) !== normName && admin3 !== admin1 && admin3 !== admin2 ? admin3 : "",
    admin4: admin4 && normalizeNameForMatch(admin4) !== normName && admin4 !== admin3 ? admin4 : "",
    source: "OpenStreetMap"
  };
}

/**
 * OpenStreetMap Nominatim API sorğusu (3–4-cü dərəcəli qəsəbə və kəndlər daxil).
 */
async function fetchNominatimGeocoding(query, signal, limit = 15) {
  const params = new URLSearchParams({
    q: query,
    countrycodes: "az",
    format: "jsonv2",
    addressdetails: "1",
    limit: String(limit),
    "accept-language": "az"
  });

  const url = `${NOMINATIM_API_URL}?${params.toString()}`;
  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error(`Nominatim HTTP xətası: ${response.status}`);
  }

  const data = await response.json();
  if (!Array.isArray(data)) {
    return [];
  }

  const valid = data
    .map(normalizeNominatimLocation)
    .filter(isValidAzerbaijanLocation);
  storeApiLocations(valid);
  return valid;
}

/**
 * Müxtəlif mənbələrdən gələn nəticələri birləşdirir və yaxın koordinatlı təkrarları çıxarır.
 */
function mergeAndDeduplicateLocations(lists) {
  const merged = [];
  for (const list of lists) {
    for (const rawLoc of list) {
      const loc = localizeLocationFields(rawLoc);
      const dupIndex = merged.findIndex((existing) => isSamePlace(existing, loc));
      if (dupIndex === -1) {
        merged.push(loc);
      } else {
        merged[dupIndex] = pickPreferredLocation(merged[dupIndex], loc);
      }
    }
  }
  return merged;
}

async function searchAzerbaijanLocations(rawQuery, signal) {
  const variants = buildQueryVariants(rawQuery);
  let hadAnySuccess = false;

  for (let idx = 0; idx < variants.length; idx++) {
    const variant = variants[idx];
    const tasks = [fetchGeocoding(variant, signal, 20)];
    if (idx <= 1) {
      tasks.push(fetchNominatimGeocoding(variant, signal, 15));
    }

    const settled = await Promise.allSettled(tasks);
    const fulfilledLists = [];

    for (const res of settled) {
      if (res.status === "fulfilled") {
        hadAnySuccess = true;
        fulfilledLists.push(res.value);
      } else if (res.reason && res.reason.name === "AbortError") {
        throw res.reason;
      }
    }

    const merged = mergeAndDeduplicateLocations(fulfilledLists);
    if (merged.length > 0) {
      return merged;
    }
  }

  if (!hadAnySuccess) {
    throw new Error("Bütün məkan axtarışı mənbələri cavab vermədi.");
  }

  return [];
}

/**
 * API-dən gələn admin1–admin4 və ölkə sahələrindən boş olmayanları birləşdirir.
 */
function formatAdminHierarchy(location, includeCountry = true) {
  const parts = [];
  const normLocName = normalizeNameForMatch(location.name);
  const candidates = [location.admin1, location.admin2, location.admin3, location.admin4];

  candidates.forEach((field) => {
    const localized = localizeAzAdminName(field);
    if (localized) {
      const normField = normalizeNameForMatch(localized);
      if (normField !== normLocName && !parts.some((p) => normalizeNameForMatch(p) === normField)) {
        parts.push(localized);
      }
    }
  });

  if (includeCountry) {
    const countryLabel =
      location.country || (location.country_code === "AZ" ? "Azərbaycan" : "");
    if (countryLabel) {
      parts.push(countryLabel);
    }
  }

  return parts.join(" • ");
}

/**
 * Eyni adlı nəticələr olduqda fərqləndirici məlumatı hazırlayır.
 */
function formatDistinctMeta(location, allResults) {
  const baseMeta = formatAdminHierarchy(location, true);
  const duplicates = allResults.filter((item) => item.name === location.name);
  if (duplicates.length > 1) {
    const coords = `${location.latitude.toFixed(2)}°, ${location.longitude.toFixed(2)}°`;
    return baseMeta ? `${baseMeta} (${coords})` : coords;
  }
  return baseMeta;
}

/**
 * Open-Meteo Forecast API sorğusu.
 */
async function fetchWeatherForecast(latitude, longitude, signal) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,cloud_cover",
    hourly: "temperature_2m,weather_code,precipitation_probability,precipitation,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset,uv_index_max,wind_speed_10m_max",
    temperature_unit: "celsius",
    wind_speed_unit: "kmh",
    timezone: "auto",
    forecast_days: "7"
  });

  const url = `${FORECAST_API_URL}?${params.toString()}`;
  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error(`Hava API HTTP xətası: ${response.status}`);
  }

  return response.json();
}

function formatDayLabel(dateStr, index) {
  if (index === 0) return "Bu gün";
  if (index === 1) return "Sabah";

  const [year, month, day] = dateStr.split("-").map(Number);
  if (!year || !month || !day) return dateStr;

  const date = new Date(Date.UTC(year, month - 1, day));
  const weekdays = [
    "Bazar",
    "Bazar ertəsi",
    "Çərşənbə axşamı",
    "Çərşənbə",
    "Cümə axşamı",
    "Cümə",
    "Şənbə"
  ];
  return `${weekdays[date.getUTCDay()]} (${String(day).padStart(2, "0")}.${String(month).padStart(2, "0")})`;
}

/**
 * Axtarış nəticələrini kartlar şəklində göstərir.
 */
function renderSearchResults(results) {
  searchResultsList.replaceChildren();

  if (results.length === 0) {
    searchResultsWrap.classList.add("hidden");
    return;
  }

  searchResultsCount.textContent = `${results.length} nəticə`;

  results.forEach((loc) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "location-card-btn";
    if (loc.id === selectedLocationId) {
      btn.classList.add("is-selected");
    }

    const textWrap = document.createElement("div");
    textWrap.className = "location-card-text";

    const nameSpan = document.createElement("span");
    nameSpan.className = "location-card-name";
    nameSpan.textContent = loc.name;

    const metaSpan = document.createElement("span");
    metaSpan.className = "location-card-meta";
    metaSpan.textContent = formatDistinctMeta(loc, results);

    textWrap.appendChild(nameSpan);
    textWrap.appendChild(metaSpan);

    const tagSpan = document.createElement("span");
    tagSpan.className = "location-card-tag";
    tagSpan.textContent = loc.id === selectedLocationId ? "Seçilib" : "Seç";

    btn.appendChild(textWrap);
    btn.appendChild(tagSpan);

    btn.addEventListener("click", () => {
      loadWeatherForLocation(loc, results);
    });

    li.appendChild(btn);
    searchResultsList.appendChild(li);
  });

  searchResultsWrap.classList.remove("hidden");
}

/**
 * "Bölgələr üzrə seç" bölməsi üçün ilkin API məlumatlarını toplayır.
 */
async function ensureRegionsLoaded() {
  if (regionsLoadedFromApi) {
    return true;
  }
  if (regionsLoadPromise) {
    return regionsLoadPromise;
  }

  setStatus("info", "Azərbaycan bölgələri API-dən yüklənir...", true);

  regionsLoadPromise = (async () => {
    try {
      const batchSize = 8;
      let anySuccess = false;

      for (let i = 0; i < REGION_SEED_PREFIXES.length; i += batchSize) {
        const batch = REGION_SEED_PREFIXES.slice(i, i + batchSize);
        const settled = await Promise.allSettled(
          batch.map((prefix) => fetchGeocoding(prefix, undefined, 100))
        );
        if (settled.some((res) => res.status === "fulfilled")) {
          anySuccess = true;
        }
      }

      if (!anySuccess || apiLocationsMap.size === 0) {
        if (!panelBrowse.classList.contains("hidden")) {
          setStatus(
            "error",
            "Bölgə məlumatları API-dən alına bilmədi. İnternet bağlantınızı yoxlayın və yenidən cəhd edin."
          );
        }
        return false;
      }

      regionsLoadedFromApi = true;
      if (!panelBrowse.classList.contains("hidden")) {
        setStatus(null, "");
      }
      return true;
    } catch {
      if (!panelBrowse.classList.contains("hidden")) {
        setStatus(
          "error",
          "Bölgə məlumatları alınarkən xəta baş verdi. İnternet bağlantınızı yoxlayın."
        );
      }
      return false;
    } finally {
      regionsLoadPromise = null;
    }
  })();

  return regionsLoadPromise;
}

/**
 * Bölgə seçildikdə həmin bölgəyə aid 2–4-cü dərəcəli məkanları da API-dən sorğulayır.
 */
async function enrichRegionFromApi(regionName) {
  const cleaned = regionName
    .replace(/\s+(Rayon|rayonu|Rayonu|City|şəhəri|Şəhəri|Muxtar Respublikası)$/i, "")
    .trim();
  const query = cleaned.length >= 3 ? cleaned : regionName;

  await Promise.allSettled([
    fetchGeocoding(query, undefined, 100),
    fetchNominatimGeocoding(query, undefined, 20)
  ]);
}

/**
 * Yalnız API cavabında faktiki mövcud olan admin1–admin4 səviyyələrinə əsasən
 * cari mərhələnin siyahısını və breadcrumb göstəricisini qurur.
 */
function renderBrowseStage() {
  browseBreadcrumb.replaceChildren();
  browseList.replaceChildren();

  // Breadcrumb: Azərbaycan -> admin1 -> admin2 -> ...
  const rootCrumb =
    browsePath.length === 0
      ? document.createElement("span")
      : document.createElement("button");
  rootCrumb.textContent = "Azərbaycan";
  if (browsePath.length === 0) {
    rootCrumb.className = "breadcrumb-current";
  } else {
    rootCrumb.type = "button";
    rootCrumb.className = "breadcrumb-btn";
    rootCrumb.addEventListener("click", () => {
      browseNavigationToken++;
      browsePath = [];
      renderBrowseStage();
    });
  }
  browseBreadcrumb.appendChild(rootCrumb);

  browsePath.forEach((segment, idx) => {
    const sep = document.createElement("span");
    sep.className = "breadcrumb-sep";
    sep.textContent = "→";
    browseBreadcrumb.appendChild(sep);

    const isLast = idx === browsePath.length - 1;
    const node = isLast ? document.createElement("span") : document.createElement("button");
    node.textContent = segment;
    if (isLast) {
      node.className = "breadcrumb-current";
    } else {
      node.type = "button";
      node.className = "breadcrumb-btn";
      node.addEventListener("click", () => {
        browseNavigationToken++;
        browsePath = browsePath.slice(0, idx + 1);
        renderBrowseStage();
      });
    }
    browseBreadcrumb.appendChild(node);
  });

  if (browsePath.length > 0) {
    browseBackBtn.classList.remove("hidden");
  } else {
    browseBackBtn.classList.add("hidden");
  }

  const allLocations = Array.from(apiLocationsMap.values());
  const adminKeys = ["admin1", "admin2", "admin3", "admin4"];

  // Cari browsePath üzrə süzgəc
  const filtered = allLocations.filter((loc) =>
    browsePath.every((val, i) => {
      const key = adminKeys[i];
      return typeof loc[key] === "string" && loc[key].trim() === val;
    })
  );

  const depth = browsePath.length;
  const nextAdminKey = depth < adminKeys.length ? adminKeys[depth] : null;

  // Növbəti inzibati səviyyənin dəyərlərini yığ
  const subGroups = new Set();
  if (nextAdminKey) {
    filtered.forEach((loc) => {
      const val = loc[nextAdminKey];
      if (typeof val === "string" && val.trim() !== "") {
        subGroups.add(val.trim());
      }
    });
  }

  const sortedGroups = Array.from(subGroups).sort((a, b) => a.localeCompare(b, "az"));
  const filterQuery = browseFilterInput ? normalizeNameForMatch(browseFilterInput.value) : "";
  const visibleGroups = filterQuery
    ? sortedGroups.filter((g) => normalizeNameForMatch(g).includes(filterQuery))
    : sortedGroups;

  // Səviyyə başlığı
  if (depth === 0) {
    browseStageTitle.textContent = "Azərbaycanın bölgələri və şəhərləri";
  } else if (sortedGroups.length > 0) {
    browseStageTitle.textContent = `${browsePath[depth - 1]} — alt bölgü və məkanlar`;
  } else {
    browseStageTitle.textContent = `${browsePath[depth - 1]} — məkanlar`;
  }

  // Əvvəlcə növbəti inzibati səviyyələri (əgər varsa) göstər
  visibleGroups.forEach((groupName) => {
    const groupCount = filtered.filter(
      (loc) => typeof loc[nextAdminKey] === "string" && loc[nextAdminKey].trim() === groupName
    ).length;

    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "location-card-btn";

    const textWrap = document.createElement("div");
    textWrap.className = "location-card-text";

    const nameSpan = document.createElement("span");
    nameSpan.className = "location-card-name";
    nameSpan.textContent = groupName;

    const metaSpan = document.createElement("span");
    metaSpan.className = "location-card-meta";
    metaSpan.textContent = `${groupCount} məkan`;

    textWrap.appendChild(nameSpan);
    textWrap.appendChild(metaSpan);

    const tagSpan = document.createElement("span");
    tagSpan.className = "location-card-tag";
    tagSpan.textContent = "Aç →";

    btn.appendChild(textWrap);
    btn.appendChild(tagSpan);

    btn.addEventListener("click", async () => {
      const navToken = ++browseNavigationToken;
      browsePath.push(groupName);
      if (browseFilterInput) {
        browseFilterInput.value = "";
      }
      renderBrowseStage();

      if (depth <= 1) {
        setStatus("info", `${groupName} üzrə məkanlar yoxlanır...`, true);
        await enrichRegionFromApi(groupName);
        if (navToken === browseNavigationToken && !panelBrowse.classList.contains("hidden")) {
          setStatus(null, "");
          renderBrowseStage();
        }
      }
    });

    li.appendChild(btn);
    browseList.appendChild(li);
  });

  // Birbaşa bu səviyyəyə aid (və ya daha aşağı səviyyəsi olmayan) məkanları göstər
  const directLocations =
    sortedGroups.length > 0 && nextAdminKey
      ? filtered.filter((loc) => !loc[nextAdminKey] || loc[nextAdminKey].trim() === "")
      : filtered;

  const deduplicatedDirect = mergeAndDeduplicateLocations([directLocations]);
  const sortedDirect = deduplicatedDirect
    .filter((loc) => !filterQuery || normalizeNameForMatch(loc.name).includes(filterQuery))
    .sort((a, b) => a.name.localeCompare(b.name, "az"));

  sortedDirect.forEach((loc) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "location-card-btn";
    if (loc.id === selectedLocationId) {
      btn.classList.add("is-selected");
    }

    const textWrap = document.createElement("div");
    textWrap.className = "location-card-text";

    const nameSpan = document.createElement("span");
    nameSpan.className = "location-card-name";
    nameSpan.textContent = loc.name;

    const metaSpan = document.createElement("span");
    metaSpan.className = "location-card-meta";
    metaSpan.textContent = formatDistinctMeta(loc, sortedDirect);

    textWrap.appendChild(nameSpan);
    textWrap.appendChild(metaSpan);

    const tagSpan = document.createElement("span");
    tagSpan.className = "location-card-tag";
    tagSpan.textContent = loc.id === selectedLocationId ? "Seçilib" : "Hava";

    btn.appendChild(textWrap);
    btn.appendChild(tagSpan);

    btn.addEventListener("click", () => {
      loadWeatherForLocation(loc);
    });

    li.appendChild(btn);
    browseList.appendChild(li);
  });

  const totalItems = visibleGroups.length + sortedDirect.length;
  browseStageCount.textContent = `${totalItems} seçim`;

  if (totalItems === 0) {
    setStatus(
      "empty",
      filterQuery
        ? `"${browseFilterInput.value.trim()}" üzrə bu siyahıda uyğun nəticə tapılmadı.`
        : "Bu bölmədə API-dən gələn məkan tapılmadı."
    );
  } else if (statusBanner.classList.contains("status-empty")) {
    setStatus(null, "");
  }
}

function formatWindDirection(deg) {
  if (typeof deg !== "number") return "";
  const dirs = ["Şm", "Şm-Ş", "Ş", "C-Ş", "C", "C-Q", "Q", "Şm-Q"];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return dirs[idx];
}

function formatUvLevel(uv) {
  if (typeof uv !== "number") return "Məlumat yoxdur";
  const rounded = Math.round(uv);
  if (rounded < 3) return `${rounded} (Aşağı)`;
  if (rounded < 6) return `${rounded} (Orta)`;
  if (rounded < 8) return `${rounded} (Yüksək)`;
  if (rounded < 11) return `${rounded} (Çox yüksək)`;
  return `${rounded} (Ekstremal)`;
}

function formatTimeOnly(isoStr) {
  if (typeof isoStr !== "string" || !isoStr.includes("T")) return "—";
  return isoStr.split("T")[1].slice(0, 5);
}

function renderCurrentWeather(location, data) {
  const current = data.current || {};
  const units = data.current_units || {};
  const daily = data.daily || {};

  currentLocationName.textContent = location.name;
  currentLocationMeta.textContent = formatAdminHierarchy(location, true);
  currentUpdateTime.textContent = current.time
    ? `Yenilənmə vaxtı: ${current.time.replace("T", " ")}`
    : "Yenilənmə vaxtı: Məlumat yoxdur";

  const weatherInfo = getWeatherInfo(current.weather_code);
  const isDay = typeof current.is_day === "number" ? current.is_day : 1;

  if (currentWeatherCard) {
    currentWeatherCard.classList.toggle("is-night", isDay === 0);
    currentWeatherCard.dataset.weather = weatherInfo.icon;
  }
  document.body.dataset.timeOfDay = isDay === 0 ? "night" : "day";

  currentIcon.replaceChildren(createWeatherIcon(weatherInfo.icon, isDay));

  const tempUnit = units.temperature_2m || "°C";
  currentTemp.textContent =
    typeof current.temperature_2m === "number"
      ? `${Math.round(current.temperature_2m)}${tempUnit}`
      : "—";

  currentCondition.textContent = weatherInfo.label;

  const todayMin = daily.temperature_2m_min && typeof daily.temperature_2m_min[0] === "number"
    ? `${Math.round(daily.temperature_2m_min[0])}°`
    : null;
  const todayMax = daily.temperature_2m_max && typeof daily.temperature_2m_max[0] === "number"
    ? `${Math.round(daily.temperature_2m_max[0])}°`
    : null;
  if (currentMinMax) {
    currentMinMax.textContent =
      todayMin && todayMax ? `Bu gün: ən aşağı ${todayMin} • ən yüksək ${todayMax}` : "";
  }

  metricApparent.textContent =
    typeof current.apparent_temperature === "number"
      ? `${Math.round(current.apparent_temperature)}${units.apparent_temperature || "°C"}`
      : "Məlumat yoxdur";

  metricHumidity.textContent =
    typeof current.relative_humidity_2m === "number"
      ? `${Math.round(current.relative_humidity_2m)}${units.relative_humidity_2m || "%"}`
      : "Məlumat yoxdur";

  if (typeof current.wind_speed_10m === "number") {
    const dir = formatWindDirection(current.wind_direction_10m);
    const speedRounded = Math.round(current.wind_speed_10m);
    const gustRounded =
      typeof current.wind_gusts_10m === "number" ? Math.round(current.wind_gusts_10m) : null;
    const gust =
      gustRounded !== null && gustRounded > speedRounded
        ? ` • güclənmə ${gustRounded} km/saat`
        : "";
    metricWind.textContent = `${speedRounded} km/saat${dir ? ` • ${dir}` : ""}${gust}`;
  } else {
    metricWind.textContent = "Məlumat yoxdur";
  }

  if (typeof current.precipitation === "number") {
    if (current.precipitation > 0 && current.precipitation < 0.1) {
      metricPrecipitation.textContent = "<0.1 mm";
    } else {
      metricPrecipitation.textContent = `${Number(current.precipitation.toFixed(1))} mm`;
    }
  } else {
    metricPrecipitation.textContent = "Məlumat yoxdur";
  }

  if (metricPressure) {
    metricPressure.textContent =
      typeof current.pressure_msl === "number"
        ? `${Math.round(current.pressure_msl)} hPa`
        : "Məlumat yoxdur";
  }

  if (metricCloud) {
    metricCloud.textContent =
      typeof current.cloud_cover === "number"
        ? `${Math.round(current.cloud_cover)}%`
        : "Məlumat yoxdur";
  }

  if (metricUv) {
    const uvVal = daily.uv_index_max && typeof daily.uv_index_max[0] === "number"
      ? daily.uv_index_max[0]
      : null;
    metricUv.textContent = formatUvLevel(uvVal);
  }

  if (metricSun) {
    const sunrise = daily.sunrise ? formatTimeOnly(daily.sunrise[0]) : "—";
    const sunset = daily.sunset ? formatTimeOnly(daily.sunset[0]) : "—";
    metricSun.textContent = `${sunrise} / ${sunset}`;
  }
}

function renderHourlyForecast(data) {
  hourlyList.replaceChildren();

  const hourly = data.hourly;
  if (!hourly || !Array.isArray(hourly.time) || hourly.time.length === 0) {
    return;
  }

  const currentTime = data.current && data.current.time ? data.current.time : "";
  const currentHourPrefix = currentTime.slice(0, 13);
  let startIndex = hourly.time.findIndex((t) => t.startsWith(currentHourPrefix));
  if (startIndex < 0) startIndex = 0;

  const endIndex = Math.min(startIndex + 24, hourly.time.length);
  const tempUnit = (data.hourly_units && data.hourly_units.temperature_2m) || "°C";

  for (let i = startIndex; i < endIndex; i++) {
    const timeStr = hourly.time[i];
    const hourLabel = timeStr.includes("T") ? timeStr.split("T")[1].slice(0, 5) : timeStr;
    const temp = hourly.temperature_2m ? hourly.temperature_2m[i] : null;
    const code = hourly.weather_code ? hourly.weather_code[i] : null;
    const isDay = hourly.is_day ? hourly.is_day[i] : 1;
    const precipProb = hourly.precipitation_probability ? hourly.precipitation_probability[i] : null;

    const info = getWeatherInfo(code);

    const card = document.createElement("div");
    card.className = "hourly-item";

    const timeEl = document.createElement("span");
    timeEl.className = "hourly-time";
    timeEl.textContent = i === startIndex ? "İndi" : hourLabel;

    const iconEl = document.createElement("div");
    iconEl.className = "hourly-icon";
    iconEl.appendChild(createWeatherIcon(info.icon, isDay));

    const tempEl = document.createElement("span");
    tempEl.className = "hourly-temp";
    tempEl.textContent = typeof temp === "number" ? `${Math.round(temp)}${tempUnit}` : "—";

    card.appendChild(timeEl);
    card.appendChild(iconEl);
    card.appendChild(tempEl);

    if (typeof precipProb === "number") {
      const precipEl = document.createElement("span");
      precipEl.className = "hourly-precip";
      precipEl.textContent = `${precipProb}%`;
      card.appendChild(precipEl);
    }

    hourlyList.appendChild(card);
  }
}

function renderDailyForecast(data) {
  dailyList.replaceChildren();

  const daily = data.daily;
  if (!daily || !Array.isArray(daily.time) || daily.time.length === 0) {
    return;
  }

  const validMins = (daily.temperature_2m_min || []).filter((v) => typeof v === "number");
  const validMaxs = (daily.temperature_2m_max || []).filter((v) => typeof v === "number");
  const weekMin = validMins.length ? Math.min(...validMins) : 0;
  const weekMax = validMaxs.length ? Math.max(...validMaxs) : 1;
  const rangeSpan = Math.max(weekMax - weekMin, 1);
  const tempUnit = (data.daily_units && data.daily_units.temperature_2m_max) || "°C";

  for (let i = 0; i < daily.time.length; i++) {
    const dateStr = daily.time[i];
    const code = daily.weather_code ? daily.weather_code[i] : null;
    const tMin = daily.temperature_2m_min ? daily.temperature_2m_min[i] : null;
    const tMax = daily.temperature_2m_max ? daily.temperature_2m_max[i] : null;
    const precipProb = daily.precipitation_probability_max ? daily.precipitation_probability_max[i] : null;

    const info = getWeatherInfo(code);

    const li = document.createElement("li");
    li.className = "daily-item";

    const dayWrap = document.createElement("div");
    dayWrap.className = "daily-day-wrap";

    const dayEl = document.createElement("span");
    dayEl.className = "daily-day";
    dayEl.textContent = formatDayLabel(dateStr, i);

    const descEl = document.createElement("span");
    descEl.className = "daily-desc";
    descEl.textContent = info.label;

    dayWrap.appendChild(dayEl);
    dayWrap.appendChild(descEl);

    const condWrap = document.createElement("div");
    condWrap.className = "daily-condition";

    const iconEl = document.createElement("div");
    iconEl.className = "daily-icon";
    iconEl.appendChild(createWeatherIcon(info.icon, 1));

    const precipEl = document.createElement("span");
    precipEl.className = "daily-precip";
    precipEl.textContent = typeof precipProb === "number" ? `${precipProb}%` : "";

    condWrap.appendChild(iconEl);
    condWrap.appendChild(precipEl);

    const tempsWrap = document.createElement("div");
    tempsWrap.className = "daily-temps";

    const minEl = document.createElement("span");
    minEl.className = "daily-min";
    minEl.textContent = typeof tMin === "number" ? `${Math.round(tMin)}°` : "—";

    const track = document.createElement("div");
    track.className = "daily-bar-track";
    track.setAttribute("aria-hidden", "true");

    if (typeof tMin === "number" && typeof tMax === "number") {
      const fill = document.createElement("div");
      fill.className = "daily-bar-fill";
      const rawLeft = ((tMin - weekMin) / rangeSpan) * 100;
      const widthPct = Math.min(100, Math.max(((tMax - tMin) / rangeSpan) * 100, 10));
      const leftPct = Math.max(0, Math.min(rawLeft, 100 - widthPct));
      fill.style.left = `${leftPct}%`;
      fill.style.width = `${widthPct}%`;
      track.appendChild(fill);
    }

    const maxEl = document.createElement("span");
    maxEl.className = "daily-max";
    maxEl.textContent = typeof tMax === "number" ? `${Math.round(tMax)}${tempUnit}` : "—";

    tempsWrap.appendChild(minEl);
    tempsWrap.appendChild(track);
    tempsWrap.appendChild(maxEl);

    li.appendChild(dayWrap);
    li.appendChild(condWrap);
    li.appendChild(tempsWrap);

    dailyList.appendChild(li);
  }
}

function saveLastLocation(location) {
  try {
    localStorage.setItem(LAST_LOCATION_STORAGE_KEY, JSON.stringify(location));
  } catch {
    // localStorage əlçatan deyilsə davam et
  }
}

function getLastLocation() {
  try {
    const raw = localStorage.getItem(LAST_LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidLocation(parsed) ? localizeLocationFields(parsed) : null;
  } catch {
    return null;
  }
}

/**
 * Seçilmiş məkan üçün hava məlumatını alır və göstərir.
 */
async function loadWeatherForLocation(location, searchResults = null, scrollIntoView = true) {
  if (activeController) {
    activeController.abort();
  }
  activeController = new AbortController();
  const currentReqId = ++requestCounter;

  selectedLocationId = location.id;
  currentSelectedLocation = location;
  saveLastLocation(location);

  if (Array.isArray(searchResults)) {
    renderSearchResults(searchResults);
  }
  if (!panelBrowse.classList.contains("hidden")) {
    renderBrowseStage();
  }

  setFormBusy(true);
  setStatus("info", `${location.name} üçün hava məlumatı yüklənir...`, true);

  try {
    const weatherData = await fetchWeatherForecast(
      location.latitude,
      location.longitude,
      activeController.signal
    );

    if (currentReqId !== requestCounter) return;

    renderCurrentWeather(location, weatherData);
    renderHourlyForecast(weatherData);
    renderDailyForecast(weatherData);

    hasRenderedWeather = true;
    weatherContent.classList.remove("hidden");
    setStatus(null, "");

    if (scrollIntoView && window.innerWidth < 960) {
      weatherContent.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  } catch (error) {
    if (error.name === "AbortError" || currentReqId !== requestCounter) {
      return;
    }
    if (!hasRenderedWeather) {
      weatherContent.classList.add("hidden");
    }
    setStatus(
      "error",
      "Hava məlumatı alınarkən xəta baş verdi. İnternet bağlantınızı yoxlayın və yenidən cəhd edin."
    );
  } finally {
    if (currentReqId === requestCounter) {
      setFormBusy(false);
    }
  }
}

/**
 * İstifadəçinin daxil etdiyi şəhər və ya rayon adı üzrə axtarışı icra edir.
 */
async function handleSearch(rawQuery, autoLoadFirst = false) {
  const query = rawQuery.trim();
  if (!query) {
    searchResultsWrap.classList.add("hidden");
    setStatus("warning", "Zəhmət olmasa şəhər və ya rayon adı daxil edin.");
    locationInput.focus();
    return;
  }

  if (activeController) {
    activeController.abort();
  }
  activeController = new AbortController();
  const currentReqId = ++requestCounter;

  setFormBusy(true);
  setStatus("info", `"${query}" axtarılır...`, true);

  try {
    const results = await searchAzerbaijanLocations(query, activeController.signal);
    if (currentReqId !== requestCounter) return;

    if (results.length === 0) {
      searchResultsWrap.classList.add("hidden");
      setStatus("empty", "Bu məkan məlumat mənbəyində tapılmadı");
      setFormBusy(false);
      return;
    }

    if (!autoLoadFirst) {
      renderSearchResults(results);
    }

    if (autoLoadFirst || results.length === 1) {
      await loadWeatherForLocation(results[0], autoLoadFirst ? null : results, !autoLoadFirst);
    } else {
      setStatus(null, "");
      setFormBusy(false);
    }
  } catch (error) {
    if (error.name === "AbortError" || currentReqId !== requestCounter) {
      return;
    }
    searchResultsWrap.classList.add("hidden");
    setStatus(
      "error",
      "Axtarış zamanı xəta baş verdi. İnternet bağlantınızı yoxlayın və yenidən cəhd edin."
    );
    setFormBusy(false);
  }
}

/**
 * "Axtarışla tap" və "Bölgələr üzrə seç" rejimləri arasında keçid.
 */
async function switchMode(mode) {
  browseNavigationToken++;
  const isSearch = mode === "search";

  tabSearch.classList.toggle("is-active", isSearch);
  tabSearch.setAttribute("aria-selected", String(isSearch));
  tabBrowse.classList.toggle("is-active", !isSearch);
  tabBrowse.setAttribute("aria-selected", String(!isSearch));

  panelSearch.classList.toggle("hidden", !isSearch);
  panelBrowse.classList.toggle("hidden", isSearch);

  setStatus(null, "");

  if (!isSearch) {
    const ok = await ensureRegionsLoaded();
    if (ok && !panelBrowse.classList.contains("hidden")) {
      renderBrowseStage();
    }
  }
}

tabSearch.addEventListener("click", () => switchMode("search"));
tabBrowse.addEventListener("click", () => switchMode("browse"));

[tabSearch, tabBrowse].forEach((tab) => {
  tab.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const nextIsSearch = tab === tabBrowse;
      const targetTab = nextIsSearch ? tabSearch : tabBrowse;
      switchMode(nextIsSearch ? "search" : "browse");
      targetTab.focus();
    }
  });
});

browseBackBtn.addEventListener("click", () => {
  if (browsePath.length > 0) {
    browseNavigationToken++;
    browsePath.pop();
    if (browseFilterInput) {
      browseFilterInput.value = "";
    }
    setStatus(null, "");
    renderBrowseStage();
  }
});

if (browseFilterInput) {
  browseFilterInput.addEventListener("input", () => {
    renderBrowseStage();
  });
}

quickCityButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const city = btn.getAttribute("data-city");
    if (city) {
      locationInput.value = city;
      handleSearch(city, true);
    }
  });
});

if (refreshWeatherBtn) {
  refreshWeatherBtn.addEventListener("click", () => {
    if (currentSelectedLocation) {
      loadWeatherForLocation(currentSelectedLocation, null, false);
    }
  });
}

/**
 * Koordinatlara əsasən OpenStreetMap Nominatim ilə real ünvan adını tapır.
 */
async function reverseGeocodeCoordinates(latitude, longitude, signal) {
  try {
    const params = new URLSearchParams({
      lat: String(latitude),
      lon: String(longitude),
      format: "jsonv2",
      addressdetails: "1",
      "accept-language": "az"
    });
    const response = await fetch(`${NOMINATIM_REVERSE_URL}?${params.toString()}`, { signal });
    if (response.ok) {
      const data = await response.json();
      const addr = data && data.address ? data.address : {};
      const name = localizeAzPlaceName(
        addr.suburb ||
          addr.neighbourhood ||
          addr.village ||
          addr.town ||
          addr.city ||
          addr.county ||
          addr.state ||
          data.name ||
          ""
      );
      if (name) {
        const countryCode = (addr.country_code || "").toUpperCase();
        return localizeLocationFields({
          id: `geo_${latitude.toFixed(4)}_${longitude.toFixed(4)}`,
          name,
          latitude,
          longitude,
          country_code: countryCode || "AZ",
          country: countryCode === "AZ" || !countryCode ? "Azərbaycan" : (addr.country || countryCode),
          admin1: addr.state || addr.region || "",
          admin2: addr.county || addr.district || "",
          admin3: addr.city || addr.town || "",
          admin4: addr.village || addr.suburb || ""
        });
      }
    }
  } catch (error) {
    if (error && error.name === "AbortError") {
      throw error;
    }
  }

  return {
    id: `geo_${latitude.toFixed(4)}_${longitude.toFixed(4)}`,
    name: "Cari mövqeyiniz",
    latitude,
    longitude,
    country_code: "AZ",
    country: "Azərbaycan",
    admin1: `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`
  };
}

/**
 * Brauzerin Geolocation API-si ilə istifadəçinin real mövqeyinə görə hava proqnozunu yükləyir.
 */
function handleGeolocation() {
  if (!navigator.geolocation) {
    setStatus("error", "Brauzeriniz məkan təyinetmə funksiyasını dəstəkləmir.");
    return;
  }

  if (activeController) {
    activeController.abort();
  }
  activeController = new AbortController();
  const currentReqId = ++requestCounter;

  setFormBusy(true);
  setStatus("info", "Olduğunuz yer müəyyən edilir...", true);

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      if (currentReqId !== requestCounter) return;
      const { latitude, longitude } = position.coords;

      try {
        setStatus("info", "Məkan adına və hava məlumatına baxılır...", true);
        const location = await reverseGeocodeCoordinates(
          latitude,
          longitude,
          activeController.signal
        );
        if (currentReqId !== requestCounter) return;
        await loadWeatherForLocation(location, null, true);
      } catch (error) {
        if (error && error.name === "AbortError") return;
        if (currentReqId === requestCounter) {
          setFormBusy(false);
          setStatus("error", "Olduğunuz yer üçün hava məlumatı alına bilmədi.");
        }
      }
    },
    (geoError) => {
      if (currentReqId !== requestCounter) return;
      setFormBusy(false);
      if (geoError.code === geoError.PERMISSION_DENIED) {
        setStatus("warning", "Məkan icazəsi verilmədi. Zəhmət olmasa brauzerdə icazə verin və ya axtarışdan istifadə edin.");
      } else if (geoError.code === geoError.TIMEOUT) {
        setStatus("error", "Məkan təyini vaxtı bitdi. Yenidən cəhd edin.");
      } else {
        setStatus("error", "Olduğunuz yer təyin edilə bilmədi.");
      }
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
  );
}

if (geolocateBtn) {
  geolocateBtn.addEventListener("click", handleGeolocation);
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  handleSearch(locationInput.value, false);
});

// İlkin açılışda son seçilmiş məkanı və ya Bakını yüklə
document.addEventListener("DOMContentLoaded", () => {
  const saved = getLastLocation();
  if (saved) {
    loadWeatherForLocation(saved, null, false);
  } else {
    handleSearch("Bakı", true);
  }
});
