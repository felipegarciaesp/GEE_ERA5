// =====================================================
// ERA5-Land Daily Aggregated - Serie diaria en un punto
// Google Earth Engine Code Editor
// =====================================================

// -----------------------------
// 1. Punto de interés
// -----------------------------
var lon = -69.147;   // cambiar
var lat = -27.343;   // cambiar
var punto = ee.Geometry.Point([lon, lat]);

Map.centerObject(punto, 9);
Map.addLayer(punto, {color: 'red'}, 'Punto de extracción');

// -----------------------------
// 2. Fechas
// -----------------------------
var fechaInicio = '1975-01-01';
var fechaFin    = '2026-06-30';

// -----------------------------
// 3. Colección ERA5-Land diaria
// -----------------------------

var era5 = ee.ImageCollection('ECMWF/ERA5_LAND/DAILY_AGGR')
  .filterDate(fechaInicio, fechaFin)
  .filterBounds(punto);

// -----------------------------
// 4. Selección de variables base
// -----------------------------

var varsBase = [
  'temperature_2m',
  'dewpoint_temperature_2m',
  'u_component_of_wind_10m',
  'v_component_of_wind_10m',
  'surface_pressure',
  'surface_solar_radiation_downwards_sum',
  'total_precipitation_sum',
  'snow_depth'
];

// -----------------------------
// 5. Función para derivar variables
// -----------------------------

var procesarImagen = function(img) {
  var t2m = img.select('temperature_2m');
  var d2m = img.select('dewpoint_temperature_2m');
  var u10 = img.select('u_component_of_wind_10m');
  var v10 = img.select('v_component_of_wind_10m');
  var sp  = img.select('surface_pressure');

  // Temperatura °C
  var t2m_c = t2m.subtract(273.15).rename('temp_2m_C');

  // Punto de rocío °C
  var d2m_c = d2m.subtract(273.15).rename('dewpoint_2m_C');

  // Humedad relativa %
  var rh = ee.Image(100).multiply(
    d2m_c.expression(
      'exp((17.625 * Td) / (243.04 + Td)) / exp((17.625 * T) / (243.04 + T))',
      {
        'Td': d2m_c,
        'T': t2m_c
      }
    )
  ).rename('humedad_relativa_perc');

  // Velocidad del viento m/s
  var windSpeed = u10.pow(2).add(v10.pow(2)).sqrt()
    .rename('vel_viento_10m_ms');

  // Dirección del viento meteorológica: grados desde donde viene
  var windDir = u10.expression(
    '(180 + (180 / pi) * atan2(u, v)) % 360',
    {
      'u': u10,
      'v': v10,
      'pi': Math.PI
    }
  ).rename('dir_viento_10m_grados');

  // Presión atmosférica hPa
  var pressure_hPa = sp.divide(100).rename('presion_hPa');

  // Precipitación total diaria mm/día
  var precip_mm = img.select('total_precipitation_sum')
    .multiply(1000)
    .rename('precipitacion_mm_dia');

  // Radiación solar incidente diaria
  // ERA5-Land entrega J/m²/día; se convierte a W/m² promedio diario
  var rad_Wm2 = img.select('surface_solar_radiation_downwards_sum')
    .divide(86400)
    .rename('radiacion_Wm2');

  // Nieve en m
  var snow = img.select('snow_depth').rename('nivel_nieve_m');
  return img.addBands([
    t2m_c,
    d2m_c,
    rh,
    windSpeed,
    windDir,
    pressure_hPa,
    precip_mm,
    rad_Wm2,
    snow
  ]);
};

var era5_proc = era5.map(procesarImagen);

// -----------------------------
// 6. Visualización en el mapa
// -----------------------------

var imgEjemplo = era5_proc
  .filterDate('2020-07-01', '2020-07-02')
  .first();
  
Map.addLayer(
  imgEjemplo.select('temp_2m_C'),
  {
    min: -15,
    max: 30,
    palette: ['0000ff', '00ffff', 'ffff00', 'ff0000']
  },
  'Temperatura 2m °C'
);

Map.addLayer(
  imgEjemplo.select('precipitacion_mm_dia'),
  {
    min: 0,
    max: 50,
    palette: ['ffffff', '99ccff', '0066ff', '000066']
  },
  'Precipitación mm/día'
);

Map.addLayer(
 imgEjemplo.select('nivel_nieve_m'),
  {
    min: 0,
    max: 1,
    palette: ['ffffff', '99ccff', '003399']
  },
  'Nivel de nieve m'
);

// -----------------------------
// 7. Extraer serie diaria al punto
// -----------------------------

var bandasExportar = [
  'temp_2m_C',
  'dewpoint_2m_C',
  'humedad_relativa_perc',
  'vel_viento_10m_ms',
  'dir_viento_10m_grados',
  'presion_hPa',
  'precipitacion_mm_dia',
  'radiacion_Wm2',
  'nivel_nieve_m'
];

var serie = era5_proc.select(bandasExportar).map(function(img) {
  var valores = img.reduceRegion({
    reducer: ee.Reducer.first(),
    geometry: punto,
    scale: 11132,
    bestEffort: true
  });

  return ee.Feature(null, valores)
    .set('fecha', img.date().format('YYYY-MM-dd'))
    .set('system:time_start', img.get('system:time_start'))
    .set('lat', lat)
    .set('lon', lon);
});

print('Serie diaria ERA5-Land', serie.limit(10));

// -----------------------------
// 8. Gráficos rápidos
// -----------------------------

//var chartTemp = ui.Chart.feature.byFeature({
//  features: serie,
//  xProperty: 'fecha',
//  yProperties: ['temp_2m_C']
//}).setOptions({
//  title: 'Temperatura diaria ERA5-Land',
//  hAxis: {title: 'Fecha'},
//  vAxis: {title: 'Temperatura °C'},
//  lineWidth: 1,
//  pointSize: 0
//});

//print(chartTemp);

//var chartPp = ui.Chart.feature.byFeature({
//  features: serie,
//  xProperty: 'fecha',
//  yProperties: ['precipitacion_mm_dia']
//}).setOptions({
//  title: 'Precipitación diaria ERA5-Land',
//  hAxis: {title: 'Fecha'},
//  vAxis: {title: 'mm/día'},
//  lineWidth: 1,
//  pointSize: 0
//});

//print(chartPp);

// -----------------------------
// 9. Exportar a Google Drive
// -----------------------------

Export.table.toDrive({
  collection: serie,
  description: 'ERA5Land_diario_punto_1975_2026',
  fileNamePrefix: 'ERA5Land_diario_punto_1975_2026',
  fileFormat: 'CSV'
});
