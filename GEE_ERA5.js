//Define area
var aoi = table

//Define start & end Date
var startDate= '2018-01-01'
var endDate = '2024-12-31'

//Define rainfall data

//CHIRPS daily (mm/day): UCSB-CHG/CHIRPS/DAILY, precipitation, 5000
//TRMM 3-Hourly (mm/day): TRMM/3B42, precipitation, 27000
//ERA daily (m/day): ECMWF/ERA5/DAILY, total_precipitation, 27830

var imageCollection = 'ECMWF/ERA5_LAND/DAILY_AGGR'
var bandName = 'total_precipitation_sum'   //'precipitation'
var resolution = 11132     //in meters


////////////////////////////////
var rainfall = ee.ImageCollection(imageCollection)
                    .filter(ee.Filter.date(startDate, endDate))
                    .select(bandName);
                    
var chart = ui.Chart.image.series({
  imageCollection: rainfall, 
  region: aoi, 
  reducer: ee.Reducer.mean(), 
  scale: resolution,
});
print(chart);

Map.addLayer (aoi)
Map.centerObject(aoi)