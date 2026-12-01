// Approximate mid-2024 populations, in millions.
// States: US Census Bureau Vintage 2024 estimates (July 1, 2024).
// Countries: UN World Population Prospects 2024, rounded. Only countries
// whose population falls within the range of US states are included.
window.STATES = [
  ["California","CA",39.43],["Texas","TX",31.29],["Florida","FL",23.37],["New York","NY",19.87],
  ["Pennsylvania","PA",13.08],["Illinois","IL",12.71],["Ohio","OH",11.88],["Georgia","GA",11.18],
  ["North Carolina","NC",11.05],["Michigan","MI",10.14],["New Jersey","NJ",9.50],["Virginia","VA",8.81],
  ["Washington","WA",7.96],["Arizona","AZ",7.58],["Tennessee","TN",7.23],["Massachusetts","MA",7.14],
  ["Indiana","IN",6.92],["Maryland","MD",6.26],["Missouri","MO",6.25],["Wisconsin","WI",5.96],
  ["Colorado","CO",5.96],["Minnesota","MN",5.79],["South Carolina","SC",5.48],["Alabama","AL",5.16],
  ["Louisiana","LA",4.60],["Kentucky","KY",4.59],["Oregon","OR",4.27],["Oklahoma","OK",4.10],
  ["Connecticut","CT",3.68],["Utah","UT",3.50],["Nevada","NV",3.27],["Iowa","IA",3.24],
  ["Arkansas","AR",3.09],["Kansas","KS",2.97],["Mississippi","MS",2.94],["New Mexico","NM",2.13],
  ["Nebraska","NE",2.01],["Idaho","ID",2.00],["West Virginia","WV",1.77],["Hawaii","HI",1.45],
  ["New Hampshire","NH",1.41],["Maine","ME",1.41],["Montana","MT",1.14],["Rhode Island","RI",1.11],
  ["Delaware","DE",1.05],["South Dakota","SD",0.92],["North Dakota","ND",0.80],["Alaska","AK",0.74],
  ["District of Columbia","DC",0.70],["Vermont","VT",0.65],["Wyoming","WY",0.59]
];

window.COUNTRIES = [
  ["Canada","CAN",39.7],["Yemen","YEM",39.4],["Poland","POL",38.5],["Morocco","MAR",38.1],
  ["Angola","AGO",37.9],["Ukraine","UKR",37.9],["Uzbekistan","UZB",36.4],["Malaysia","MYS",35.6],
  ["Mozambique","MOZ",34.6],["Ghana","GHA",34.4],["Peru","PER",34.2],["Saudi Arabia","SAU",33.9],
  ["Madagascar","MDG",31.9],["Côte d'Ivoire","CIV",31.9],["Nepal","NPL",29.7],["Cameroon","CMR",29.1],
  ["Venezuela","VEN",28.4],["Niger","NER",27.0],["Australia","AUS",26.7],["North Korea","PRK",26.5],
  ["Syria","SYR",24.7],["Mali","MLI",24.5],["Burkina Faso","BFA",23.5],["Taiwan","TWN",23.2],
  ["Sri Lanka","LKA",23.1],["Malawi","MWI",21.7],["Zambia","ZMB",21.1],["Kazakhstan","KAZ",20.6],
  ["Chad","TCD",20.3],["Chile","CHL",19.8],["Romania","ROU",19.0],["Somalia","SOM",19.0],
  ["Senegal","SEN",18.5],["Guatemala","GTM",18.4],["Netherlands","NLD",18.2],["Ecuador","ECU",18.1],
  ["Cambodia","KHM",17.6],["Zimbabwe","ZWE",16.6],["Guinea","GIN",14.8],["Benin","BEN",14.5],
  ["Rwanda","RWA",14.3],["Burundi","BDI",14.0],["Bolivia","BOL",12.4],["Tunisia","TUN",12.3],
  ["South Sudan","SSD",11.9],["Haiti","HTI",11.8],["Belgium","BEL",11.8],["Jordan","JOR",11.6],
  ["Dominican Rep.","DOM",11.4],["UAE","ARE",11.0],["Cuba","CUB",11.0],["Honduras","HND",10.8],
  ["Czechia","CZE",10.7],["Sweden","SWE",10.6],["Tajikistan","TJK",10.6],["Papua New Guinea","PNG",10.6],
  ["Portugal","PRT",10.4],["Azerbaijan","AZE",10.3],["Greece","GRC",10.0],["Hungary","HUN",9.7],
  ["Togo","TGO",9.5],["Israel","ISR",9.4],["Austria","AUT",9.1],["Belarus","BLR",9.1],
  ["Switzerland","CHE",8.9],["Sierra Leone","SLE",8.6],["Laos","LAO",7.8],["Turkmenistan","TKM",7.5],
  ["Hong Kong","HKG",7.4],["Libya","LBY",7.4],["Kyrgyzstan","KGZ",7.2],["Nicaragua","NIC",7.0],
  ["Paraguay","PRY",6.9],["Serbia","SRB",6.7],["Bulgaria","BGR",6.4],["El Salvador","SLV",6.3],
  ["Rep. of Congo","COG",6.3],["Denmark","DNK",6.0],["Singapore","SGP",6.0],["Lebanon","LBN",5.8],
  ["Finland","FIN",5.6],["Norway","NOR",5.6],["Liberia","LBR",5.6],["Slovakia","SVK",5.5],
  ["Palestine","PSE",5.5],["Ireland","IRL",5.3],["Oman","OMN",5.3],["Central African Rep.","CAF",5.3],
  ["New Zealand","NZL",5.2],["Mauritania","MRT",5.2],["Costa Rica","CRI",5.1],["Kuwait","KWT",4.9],
  ["Panama","PAN",4.5],["Croatia","HRV",3.9],["Georgia","GEO",3.8],["Eritrea","ERI",3.5],
  ["Mongolia","MNG",3.5],["Uruguay","URY",3.4],["Bosnia & Herz.","BIH",3.2],["Qatar","QAT",3.0],
  ["Armenia","ARM",3.0],["Namibia","NAM",3.0],["Moldova","MDA",3.0],["Lithuania","LTU",2.9],
  ["Jamaica","JAM",2.8],["Albania","ALB",2.8],["Gambia","GMB",2.8],["Gabon","GAB",2.5],
  ["Botswana","BWA",2.5],["Lesotho","LSO",2.3],["Guinea-Bissau","GNB",2.2],["Slovenia","SVN",2.1],
  ["Latvia","LVA",1.9],["Equatorial Guinea","GNQ",1.9],["North Macedonia","MKD",1.8],["Kosovo","XKX",1.6],
  ["Bahrain","BHR",1.6],["Trinidad & Tobago","TTO",1.5],["Estonia","EST",1.4],["Timor-Leste","TLS",1.4],
  ["Cyprus","CYP",1.36],["Mauritius","MUS",1.27],["Eswatini","SWZ",1.24],["Djibouti","DJI",1.17],
  ["Fiji","FJI",0.93],["Comoros","COM",0.87],["Guyana","GUY",0.83],["Solomon Is.","SLB",0.82],
  ["Bhutan","BTN",0.79],["Luxembourg","LUX",0.67],["Suriname","SUR",0.63],["Montenegro","MNE",0.62],
  ["Malta","MLT",0.54],["Cabo Verde","CPV",0.52]
];
