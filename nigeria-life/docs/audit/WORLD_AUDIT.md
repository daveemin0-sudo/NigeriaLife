# Nigeria Life — World Audit

Base commit: `bf55dab`. Branch: `cursor/stage-1-integrate-181d`. Build served at `http://localhost:4362/` (vite preview). Viewport: **390×844** touch.

Method: every destination was booked through the map (keke/taxi/bike/walk) where a pin existed; the ride cinematic was skipped after start so set-down still ran. Enterable PlaceSpecs without a destination used the roadside door card. A place is **not** marked fine unless arrival, on-site and overview images were captured and checked. Teleport fallbacks (`teleport-street-fallback` / `teleport-enter-fallback`) are audit tooling paths when no map pin exists — they are **not** scored as wrong location (including booked-vs-shown district chrome after a teleport). Wrong location is only recorded on map/door arrivals when the booked district disagrees with the shown district.

## Totals

| Metric | Count |
|---|---:|
| Places in scope | 276 |
| Visited with photos | 3 |
| Could not visit / no photos | 273 |
| Defect instances | 198 |
| P0 | 194 |
| P1 | 0 |
| P2 | 4 |
| P3 | 0 |

### By category

| Category | Count |
|---|---:|
| broken activity | 194 |
| UI overlap | 3 |
| staff in the wrong place | 1 |

## Worst 30 places

| Rank | Place | City | Score | Top defects |
|---:|---|---|---:|---|
| 1 | Murtala Muhammed International Airport (LOS) | lagos | 16 | P2 UI overlap; P2 staff in the wrong place |
| 2 | St. Nicholas Lagos General Hospital | lagos | 8 | P2 UI overlap |
| 3 | University of Lagos (UNILAG) | lagos | 8 | P2 UI overlap |

## Could not visit

| Place | City | Reason |
|---|---|---|
| National Stadium, Surulere | lagos | Protocol error (Page.captureScreenshot): Unable to capture screenshot |
| Apapa Port | lagos | Protocol error (Runtime.callFunctionOn): Target closed |
| Quilox Nightclub | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Eko Commercial Bank & Wealth Hub | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Mama Put Buka & Chop Life Bar | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Everyday Supermarket | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Lagos Area Command Police Headquarters | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Victoria Residence Estate | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Jibowu Motor Park | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Nike Art Gallery & Cultural Studio | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Co-Creation Hub (CcHub Yaba) | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Computer Village (Otigba Technology Market) | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Dangote Petroleum Refinery | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Apapa Marine Fuel Depot | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| National Arts Theatre | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Redemption Cathedral | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Naija Radio House | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| New Afrika Shrine | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| i-Fitness | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Balogun Market | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Freedom Park | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Lagos Central Mosque | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Polling Unit 001 | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Federal Passport Office, Alagbon | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Visa & Consular Desk | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Adeola Odeku Bureau de Change | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Health · Yellow Card Centre | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Elegushi Beach | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Lekki Conservation Centre | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| The Palms Mall | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Amala Shitta | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Mama Bisi's Hair & Beauty Salon (Surulere) | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Oga Sunday Viewing Centre | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Ivory Rooftop Sky Lounge | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Marina Towers | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| The Library | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Sankofa Motors | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Eko Marina | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Eko Executive Airfield | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Eko Grand Hotel | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Chevron Nigeria | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Nicon Hotel | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| 1004 Estate | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Bonny Camp | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Lekki Phase 1 | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Greensprings School | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Chrisland School | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Lagos State Police Command | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| EFCC Zonal Office | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Ikeja Golf Club | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Lagos State Government House | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| NaijaPetro, Island | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| NaijaPetro, Bridge End | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| NaijaPetro, Mainland | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| NaijaPetro, Lekki | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| NaijaPetro, Chevron | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| NaijaPetro, Ajah | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| NaijaPetro, Awoyaya | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| NaijaPetro, Eleko | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| NaijaPetro, Free Zone | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Computer Village | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Ikeja City Mall | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Allen Lounge | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Oshodi Transport Interchange | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| LASUTH | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Ladipo Auto Market | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Ikeja GRA | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Naija Fresh Supermarket | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Chop Express | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Faith Arena | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Murtala Muhammed International Airport | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Mama Bisi's Hair & Beauty Salon | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Allen Hair & Barbing Salon | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Mai Suya Spot | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Eko Commercial Bank, Allen | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Awolowo Way Fashion House | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Awolowo Way Pharmacy | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Ikeja Computer School | lagos | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| FCT Police Command | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Nnamdi Azikiwe International Airport (ABV) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Savanna Bank | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Federal Secretariat Complex | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Utako Motor Park | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Federal Green Cab Rank | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Aso Rock & Three Arms Monolith | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja National Mosque | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| National Christian Centre (Ecumenical) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Eagle Square National Parade Ground | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| World Trade Centre Abuja (WTC) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| International Conference Centre (ICC) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Central Bank of Nigeria Headquarters (CBN) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| NNPC Towers (National Petroleum Headquarters) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| National Library of Nigeria (Abuja) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja Arts & Crafts Village | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Federal Ministry of Finance Headquarters | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Defence Headquarters (Ship House) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Securities and Exchange Commission (SEC HQ) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Radio House Abuja (FRCN Complex) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Federal High Court Headquarters (Abuja) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Bank of Industry Tower (BOI) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| State House (Presidential Villa, Aso Rock) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| National Assembly Complex (Senate & Reps) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Supreme Court of Nigeria | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| ECOWAS Commission Secretariat | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Asokoro District General Hospital | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Sunrise Waterpark & Hillside Resort (Asokoro) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| IBB International Golf and Country Club | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Mogadishu Cantonment (Abacha Barracks) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| National Open University of Nigeria (HQ) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Transcorp Hilton Hotel (Maitama) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Millennium Park (Maitama) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Unity Fountain & Civic Square | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Maitama District Hospital | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Farmers' Market (Maitama) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| The Dome Entertainment & Leisure Hub | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Dunes Centre Luxury Lifestyle Mall | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Amazon Street Executive Lounge & Garden | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Maitama Amusement & Recreation Park | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Ministers' Hill Panoramic Lookout | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Banex Plaza Commercial & Tech Hub | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Hustle & Bustle Club & Restaurant | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Moscow Underground VIP Club | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| 345 Nightlife & Ultra Lounge | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Trukadero By Bowling Entertainment Centre | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Wuse Main Market (Zone 5 / Wuse Axis) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Cubana Lounge & Suites (Wuse 2) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Play Imperial Lounge & Nightclub | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| City Park Recreation Garden (Wuse 2) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Emab Plaza Technology & Commercial Centre | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Jabi Lake Mall & Boardwalk | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Jabi Lake Park & Waterfront Promenade | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Jabi Central Motor Park & Bus Terminal | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Economic and Financial Crimes Commission (EFCC HQ) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Jabi Boat Club (JBC Waterside Lounge) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Nisa Premier Hospital & Specialist Centre | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Garki International Model Market | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Area 1 Shopping Centre (Garki 1) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| NIPOST General Post Office (Area 10) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Garki General Hospital | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Hawthorn Suites by Wyndham (Garki) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Old Parade Ground Sports Complex (Area 10) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| 1st Avenue Commercial Boulevard (Gwarinpa) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| 3rd Avenue Food & Nightlife Strip (Gwarinpa) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Gwarinpa General Hospital | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Charlie Boy Bus Stop & Transit Hub | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Moshood Abiola National Stadium (Abuja) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Magic Land Theme Park (Near City Gate) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja City Gate Monumental Arch | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Package B Sports Complex & Training Pitches | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Zuma Rock Natural Monolith (Gateway to Abuja) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Madalla International Cattle & Grain Market | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Giri Highway Interchange Transit Hub | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| University of Abuja Main Campus (Gwagwalada) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Chemian Commercial Plaza (Gwarinpa) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Katampe Hill (Geographic Centre of Nigeria) | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Jahi Modern Commercial & Tech Strip | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Mabushi Federal Works Complex | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Kubwa Model Community Market | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Dugba Traditional Pottery & Art Market | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Federal Passport Office, Abuja | abuja | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Rivers State Police Command | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt International Airport (PHC Omagwa) | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Delta Bank | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Waterlines Motor Park | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Famous Port Harcourt Bole & Fish Spot | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Petroleum Refinery & Tank Farms | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| University of Port Harcourt (UNIPORT) | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Onne Sea Port & Oil & Gas Free Zone | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Kidney Island Marine Logistics Terminal | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Bonny Island Marine Passenger Jetty | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Hotel Presidential (Old GRA) | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Adokiye Amiesimaka Liberation Stadium | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Pleasure Park (Aba Road) | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| University of Port Harcourt Teaching Hospital (UPTH) | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Rivers State University (RSU Nkpolu-Oroworukwo) | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Mile One International Market (Diobu) | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Creek Road Marine Market (Town) | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Trans-Amadi Industrial & Petrochemical Layout | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Oil Mill Market (Rumuokwurusi) | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Genesis Deluxe Cinema & Entertainment (GRA 2) | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| SPAR Hypermarket & Mall (Azikiwe Road) | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Isaac Boro Garden Peace Park | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Club 1928 (Colonial Heritage) | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Rivers State Government House (Brick House) | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Garrison Roundabout Commercial Junction | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Rumuokoro Flyover Bus Terminal & Junction | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Peter Odili Road Waterfront Commercial Strip | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Ada George Commercial Boulevard | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Slaughter Market (Trans-Amadi Abattoir) | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Borokiri Coastal Wharf & Community | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abonnema Wharf Marine Terminal | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Aggrey Road Commercial & Heritage High Street | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Bundu Waterside Artisan Fish Jetty | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Federal Passport Office, Port Harcourt | port_harcourt | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Balogun Market | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Amala Shitta | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Marina Towers | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Freedom Park | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Ivory Rooftop | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| The Library | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| i-Fitness | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Lekki Conservation Centre | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Naija Radio House | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Polling Unit 001 & NIN Centre | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| New Afrika Shrine | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Lagos Central Mosque | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| The Palms Mall | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Elegushi Beach | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Lagos Executive Barbershop | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| NaijaPetro Mart, Ikeja | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Eko Grand Hotel · 2nd floor | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Eko Grand Hotel · your room | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Nicon Hotel · 8th floor | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Nicon Hotel · your room | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Nicon Hotel · presidential suite | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Nicon Hotel · the pool | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| National Assembly | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Transcorp Hilton Abuja | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Central Bank of Nigeria | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Millennium Tower | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| National Hospital Abuja | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja National Mosque | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| National Christian Centre | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Moscow Underground | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| 345 Nightlife | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Hustle & Bustle | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Cubana Lounge | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Play Imperial | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Trukadero Bowling | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Banex Plaza | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Emab Plaza | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| City Park | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Mile 1 Market | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Mall | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Hotel Presidential | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Your room, Hotel Presidential | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Garden City Lounge | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Mama Ibinabo's Kitchen | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Isaac Boro Park | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja Offices | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja Chambers | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja Secretariat | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja Supermarket | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja Mini Mart | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja Provision Store | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja Bank | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja Microfinance | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja Bureau | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja Market | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja Suites | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja hotel room | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja Palace Hotel | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja hotel room | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja Creek Hotel | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Abuja hotel room | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Offices | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Chambers | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Secretariat | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Supermarket | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Mini Mart | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Provision Store | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Bank | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Microfinance | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Bureau | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Market | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Suites | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt hotel room | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Palace Hotel | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt hotel room | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt Creek Hotel | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Port Harcourt hotel room | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Upper Level · Food Court, Duty Free & Viewing Gallery | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |
| Ikeja City Mall · Upper level | unknown | Attempted to use detached Frame 'BC0143D7DCFB7380869CAA756F33CDF9'. |

## Full place table

| Place | City | Booked district | Set-down | Actual district | Match | Expected | Shown as | Path | Defects (P0–P3) |
|---|---|---|---|---|---|---|---|---|---|
| 1st Avenue Commercial Boulevard (Gwarinpa) | abuja | 1st Avenue, Gwarinpa Estate | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| 345 Nightlife & Ultra Lounge | abuja | Adetokunbo Ademola Crescent, Wuse 2 | — | — | — | BUILDING | — | — | P0:broken activity |
| 3rd Avenue Food & Nightlife Strip (Gwarinpa) | abuja | 3rd Avenue, Gwarinpa Estate | — | — | — | BUILDING | — | — | P0:broken activity |
| Abuja Arts & Crafts Village | abuja | Central Business District (Behind Silverbird) | — | — | — | BUILDING | — | — | P0:broken activity |
| Abuja City Gate Monumental Arch | abuja | Airport Expressway Entrance, Kukwaba | — | — | — | BUILDING | — | — | P0:broken activity |
| Abuja National Mosque | abuja | Independence Avenue, Central Business District | — | — | — | BUILDING | — | — | P0:broken activity |
| Amazon Street Executive Lounge & Garden | abuja | Amazon Street, Maitama | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Area 1 Shopping Centre (Garki 1) | abuja | Moshood Abiola Way, Area 1, Garki | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Aso Rock & Three Arms Monolith | abuja | Three Arms Zone, Asokoro | — | — | — | BUILDING | — | — | P0:broken activity |
| Asokoro District General Hospital | abuja | Nelson Mandela Street, Asokoro | — | — | — | BUILDING | — | — | P0:broken activity |
| Banex Plaza Commercial & Tech Hub | abuja | Aminu Kano Crescent, Wuse 2 | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Bank of Industry Tower (BOI) | abuja | Plot 256, Zone AO, Off Herbert Macaulay Way | — | — | — | BUILDING | — | — | P0:broken activity |
| Central Bank of Nigeria Headquarters (CBN) | abuja | Tafawa Balewa Way, Central Business District | — | — | — | BUILDING | — | — | P0:broken activity |
| Charlie Boy Bus Stop & Transit Hub | abuja | Expressway Interchange, Gwarinpa | — | — | — | BUILDING | — | — | P0:broken activity |
| Chemian Commercial Plaza (Gwarinpa) | abuja | 3rd Avenue Corner, Gwarinpa | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| City Park Recreation Garden (Wuse 2) | abuja | Ahmadu Bello Way, Wuse 2 | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Cubana Lounge & Suites (Wuse 2) | abuja | Plot 130, Adetokunbo Ademola Crescent, Wuse 2 | — | — | — | BUILDING | — | — | P0:broken activity |
| Defence Headquarters (Ship House) | abuja | Olusegun Obasanjo Way, Central Business District | — | — | — | BUILDING | — | — | P0:broken activity |
| Dugba Traditional Pottery & Art Market | abuja | Ahmadu Bello South, Garki | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Dunes Centre Luxury Lifestyle Mall | abuja | 44 Aguiyi Ironsi Way, Maitama | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Eagle Square National Parade Ground | abuja | Shehu Shagari Way, Central Business District | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Economic and Financial Crimes Commission (EFCC HQ) | abuja | Plot 301/302, Institution and Research District, Jabi | — | — | — | BUILDING | — | — | P0:broken activity |
| ECOWAS Commission Secretariat | abuja | 101 Yakubu Gowon Crescent, Asokoro | — | — | — | BUILDING | — | — | P0:broken activity |
| Emab Plaza Technology & Commercial Centre | abuja | Aminu Kano Crescent, Wuse 2 | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Farmers' Market (Maitama) | abuja | IBB Way, Maitama | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| FCT Police Command | abuja | Garki, Abuja | — | — | — | BUILDING | — | — | P0:broken activity |
| Federal Green Cab Rank | abuja | Shehu Shagari Way, Central Business District | — | — | — | BUILDING | — | — | P0:broken activity |
| Federal High Court Headquarters (Abuja) | abuja | Shehu Shagari Way, Central Business District | — | — | — | BUILDING | — | — | P0:broken activity |
| Federal Ministry of Finance Headquarters | abuja | Ahmadu Bello Way, Central Business District | — | — | — | BUILDING | — | — | P0:broken activity |
| Federal Passport Office, Abuja | abuja | Garki · Independence Avenue | — | — | — | BUILDING | — | — | P0:broken activity |
| Federal Secretariat Complex | abuja | Shehu Shagari Way, Central Business District | — | — | — | BUILDING | — | — | P0:broken activity |
| Garki General Hospital | abuja | Tafawa Balewa Way, Area 8, Garki | — | — | — | BUILDING | — | — | P0:broken activity |
| Garki International Model Market | abuja | Lafia Road, Garki 2 | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Giri Highway Interchange Transit Hub | abuja | Airport Road & Lokoja Highway Interchange, Giri | — | — | — | BUILDING | — | — | P0:broken activity |
| Gwarinpa General Hospital | abuja | 3rd Avenue, Gwarinpa Estate | — | — | — | BUILDING | — | — | P0:broken activity |
| Hawthorn Suites by Wyndham (Garki) | abuja | 1 Uke Street, Off Ahmadu Bello Way, Garki 2 | — | — | — | BUILDING | — | — | P0:broken activity |
| Hustle & Bustle Club & Restaurant | abuja | Aminu Kano Crescent, Wuse 2 | — | — | — | BUILDING | — | — | P0:broken activity |
| IBB International Golf and Country Club | abuja | 41 Aso Drive, Maitama / Asokoro Greenbelt | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| International Conference Centre (ICC) | abuja | Herbert Macaulay Way, Central Business District | — | — | — | BUILDING | — | — | P0:broken activity |
| Jabi Boat Club (JBC Waterside Lounge) | abuja | N10 Alex Ekwueme Way, Jabi Lake | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Jabi Central Motor Park & Bus Terminal | abuja | Obafemi Awolowo Way, Jabi | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Jabi Lake Mall & Boardwalk | abuja | Bala Sokoto Way, Jabi Waterfront | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Jabi Lake Park & Waterfront Promenade | abuja | Alex Ekwueme Way, Jabi | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Jahi Modern Commercial & Tech Strip | abuja | Jahi District Central Boulevard, Abuja | — | — | — | BUILDING | — | — | P0:broken activity |
| Katampe Hill (Geographic Centre of Nigeria) | abuja | Katampe Extension Ridge, Abuja | — | — | — | BUILDING | — | — | P0:broken activity |
| Kubwa Model Community Market | abuja | Kubwa Expressway Corridor, Bwari Area Council | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Mabushi Federal Works Complex | abuja | Mabushi Corridor, Federal Capital Territory | — | — | — | BUILDING | — | — | P0:broken activity |
| Madalla International Cattle & Grain Market | abuja | Madalla Junction, Niger / Abuja Boundary | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Magic Land Theme Park (Near City Gate) | abuja | Plot 444, Constitution Avenue, Kukwaba | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Maitama Amusement & Recreation Park | abuja | Off IBB Way, Maitama | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Maitama District Hospital | abuja | Aguiyi Ironsi Street, Maitama | — | — | — | BUILDING | — | — | P0:broken activity |
| Millennium Park (Maitama) | abuja | Maitama Green Corridor, Near Unity Fountain | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Ministers' Hill Panoramic Lookout | abuja | Ministers' Hill Road, Katampe / Maitama Ridge | — | — | — | BUILDING | — | — | P0:broken activity |
| Mogadishu Cantonment (Abacha Barracks) | abuja | Keffi Road, Asokoro Extension | — | — | — | BUILDING | — | — | P0:broken activity |
| Moscow Underground VIP Club | abuja | 35 Adetokunbo Ademola Crescent, Wuse 2 | — | — | — | BUILDING | — | — | P0:broken activity |
| Moshood Abiola National Stadium (Abuja) | abuja | Airport Road Corridor, Kukwaba | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| National Assembly Complex (Senate & Reps) | abuja | Three Arms Zone, Asokoro | — | — | — | BUILDING | — | — | P0:broken activity |
| National Christian Centre (Ecumenical) | abuja | Central Business District, Abuja | — | — | — | BUILDING | — | — | P0:broken activity |
| National Library of Nigeria (Abuja) | abuja | Plot 274, Sanusi Dantata House, CBD | — | — | — | BUILDING | — | — | P0:broken activity |
| National Open University of Nigeria (HQ) | abuja | Plot 91, Cadastral Zone, Jabi / Asokoro Axis | — | — | — | BUILDING | — | — | P0:broken activity |
| NIPOST General Post Office (Area 10) | abuja | Area 10, Garki | — | — | — | BUILDING | — | — | P0:broken activity |
| Nisa Premier Hospital & Specialist Centre | abuja | 15/21 Alex Ekwueme Way, Jabi | — | — | — | BUILDING | — | — | P0:broken activity |
| Nnamdi Azikiwe International Airport (ABV) | abuja | Airport Road, Abuja | — | — | — | BUILDING | — | — | P0:broken activity |
| NNPC Towers (National Petroleum Headquarters) | abuja | Herbert Macaulay Way, Central Business District | — | — | — | BUILDING | — | — | P0:broken activity |
| Old Parade Ground Sports Complex (Area 10) | abuja | Festival Road, Area 10, Garki | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Package B Sports Complex & Training Pitches | abuja | Stadium Ring Road, Kukwaba | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Play Imperial Lounge & Nightclub | abuja | Adetokunbo Ademola Crescent, Wuse 2 | — | — | — | BUILDING | — | — | P0:broken activity |
| Radio House Abuja (FRCN Complex) | abuja | Area 10 / Garki Corner, Herbert Macaulay Way | — | — | — | BUILDING | — | — | P0:broken activity |
| Savanna Bank | abuja | Shehu Shagari Way, Central Business District | — | — | — | BUILDING | — | — | P0:broken activity |
| Securities and Exchange Commission (SEC HQ) | abuja | Tower 421, Constitution Avenue, CBD | — | — | — | BUILDING | — | — | P0:broken activity |
| State House (Presidential Villa, Aso Rock) | abuja | Aso Rock Presidential Compound, Asokoro | — | — | — | BUILDING | — | — | P0:broken activity |
| Sunrise Waterpark & Hillside Resort (Asokoro) | abuja | Sunrise Hills, Kugbo / Asokoro Heights | — | — | — | BUILDING | — | — | P0:broken activity |
| Supreme Court of Nigeria | abuja | Three Arms Zone, Asokoro | — | — | — | BUILDING | — | — | P0:broken activity |
| The Dome Entertainment & Leisure Hub | abuja | Plot 423, Adekunle Fajuyi Way, Central / Maitama Border | — | — | — | BUILDING | — | — | P0:broken activity |
| Transcorp Hilton Hotel (Maitama) | abuja | 1 Aguiyi Ironsi Street, Maitama | — | — | — | BUILDING | — | — | P0:broken activity |
| Trukadero By Bowling Entertainment Centre | abuja | 131B Ademola Adetokunbo Crescent, Wuse 2 | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Unity Fountain & Civic Square | abuja | Shehu Shagari Way & Ironsi Corner, Maitama | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| University of Abuja Main Campus (Gwagwalada) | abuja | Airport Expressway Corridor, Gwagwalada | — | — | — | BUILDING | — | — | P0:broken activity |
| Utako Motor Park | abuja | Central Business District, Abuja | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| World Trade Centre Abuja (WTC) | abuja | Constitution Avenue, Central Business District | — | — | — | BUILDING | — | — | P0:broken activity |
| Wuse Main Market (Zone 5 / Wuse Axis) | abuja | Kashim Ibrahim Way, Wuse Zone 5 | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Zuma Rock Natural Monolith (Gateway to Abuja) | abuja | Abuja-Kaduna Expressway, Madalla | — | — | — | BUILDING | — | — | P0:broken activity |
| 1004 Estate | lagos | Residential estate | — | — | — | BUILDING | — | — | P0:broken activity |
| Adeola Odeku Bureau de Change | lagos | Victoria Island FX corridor | — | — | — | BUILDING | — | — | P0:broken activity |
| Allen Hair & Barbing Salon | lagos | Salon & barber | — | — | — | BUILDING | — | — | P0:broken activity |
| Allen Lounge | lagos | Lounge & club | — | — | — | BUILDING | — | — | P0:broken activity |
| Amala Shitta | lagos | Shitta Roundabout, Surulere | — | — | — | BUILDING | — | — | P0:broken activity |
| Apapa Marine Fuel Depot | lagos | Burma Road, Apapa | — | — | — | BUILDING | — | — | P0:broken activity |
| Apapa Port | lagos | Creek Road, Apapa | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Awolowo Way Fashion House | lagos | Tailor & fashion | — | — | — | BUILDING | — | — | P0:broken activity |
| Awolowo Way Pharmacy | lagos | Pharmacy | — | — | — | BUILDING | — | — | P0:broken activity |
| Balogun Market | lagos | Balogun Street, Lagos Island | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Bonny Camp | lagos | Army barracks | — | — | — | BUILDING | — | — | P0:broken activity |
| Chevron Nigeria | lagos | Oil & gas headquarters | — | — | — | BUILDING | — | — | P0:broken activity |
| Chop Express | lagos | Fast food | — | — | — | BUILDING | — | — | P0:broken activity |
| Chrisland School | lagos | Private school | — | — | — | BUILDING | — | — | P0:broken activity |
| Co-Creation Hub (CcHub Yaba) | lagos | Herbert Macaulay Way, Yaba | — | — | — | BUILDING | — | — | P0:broken activity |
| Computer Village | lagos | Gadget market | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Computer Village (Otigba Technology Market) | lagos | Otigba Street, Ikeja | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Dangote Petroleum Refinery | lagos | Lekki Free Zone, Lekki-Epe Expressway | — | — | — | BUILDING | — | — | P0:broken activity |
| EFCC Zonal Office | lagos | Government office | — | — | — | BUILDING | — | — | P0:broken activity |
| Eko Commercial Bank & Wealth Hub | lagos | Broad Street, Lagos Island | — | — | — | BUILDING | — | — | P0:broken activity |
| Eko Commercial Bank, Allen | lagos | Bank | — | — | — | BUILDING | — | — | P0:broken activity |
| Eko Executive Airfield | lagos | Private airfield | — | — | — | BUILDING | — | — | P0:broken activity |
| Eko Grand Hotel | lagos | Hotel | — | — | — | BUILDING | — | — | P0:broken activity |
| Eko Marina | lagos | Marina | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Elegushi Beach | lagos | Ikate Elegushi, Lekki Peninsula | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Everyday Supermarket | lagos | Lagos Island | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Faith Arena | lagos | Church | — | — | — | BUILDING | — | — | P0:broken activity |
| Federal Passport Office, Alagbon | lagos | Alagbon Close, Ikoyi | — | — | — | BUILDING | — | — | P0:broken activity |
| Freedom Park | lagos | Old Prison Ground, Broad Street, Lagos Island | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Greensprings School | lagos | Private school | — | — | — | BUILDING | — | — | P0:broken activity |
| i-Fitness | lagos | Bourdillon Road, Ikoyi | — | — | — | BUILDING | — | — | P0:broken activity |
| Ikeja City Mall | lagos | Mall | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Ikeja Computer School | lagos | Training centre | — | — | — | BUILDING | — | — | P0:broken activity |
| Ikeja Golf Club | lagos | Golf club | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Ikeja GRA | lagos | Estate | — | — | — | BUILDING | — | — | P0:broken activity |
| Ivory Rooftop Sky Lounge | lagos | Adeola Odeku Street, Victoria Island | — | — | — | BUILDING | — | — | P0:broken activity |
| Jibowu Motor Park | lagos | Ikorodu Road Corridor, Mainland | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Ladipo Auto Market | lagos | Auto parts & mechanics | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Lagos Area Command Police Headquarters | lagos | Lagos Island | — | — | — | BUILDING | — | — | P0:broken activity |
| Lagos Central Mosque | lagos | Nnamdi Azikiwe Street, Lagos Island | — | — | — | BUILDING | — | — | P0:broken activity |
| Lagos State Government House | lagos | Government | — | — | — | BUILDING | — | — | P0:broken activity |
| Lagos State Police Command | lagos | Police | — | — | — | BUILDING | — | — | P0:broken activity |
| LASUTH | lagos | Hospital | — | — | — | BUILDING | — | — | P0:broken activity |
| Lekki Conservation Centre | lagos | Lekki-Epe Expressway, Chevron Corridor, Lekki | — | — | — | BUILDING | — | — | P0:broken activity |
| Lekki Phase 1 | lagos | Residential estate | — | — | — | BUILDING | — | — | P0:broken activity |
| Mai Suya Spot | lagos | Suya | — | — | — | BUILDING | — | — | P0:broken activity |
| Mama Bisi's Hair & Beauty Salon | lagos | Salon & barber | — | — | — | BUILDING | — | — | P0:broken activity |
| Mama Bisi's Hair & Beauty Salon (Surulere) | lagos | Adeniran Ogunsanya Street, Surulere | — | — | — | BUILDING | — | — | P0:broken activity |
| Mama Put Buka & Chop Life Bar | lagos | Lagos Island | — | — | — | BUILDING | — | — | P0:broken activity |
| Marina Towers | lagos | Marina, Lagos Island | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Murtala Muhammed International Airport | lagos | International airport | — | — | — | BUILDING | — | — | P0:broken activity |
| Murtala Muhammed International Airport (LOS) | lagos | Ikeja Aviation Corridor | 260,257 | Ikeja Aviation Corridor / Murtala Muhammed Airport (LOS) / Interior • Ikeja Aviation Corridor / Ikeja Aviation Corridor · 40 things to do · 20 people here | yes | BUILDING | BUILDING | map-keke | P2:UI overlap<br>P2:staff in the wrong place |
| Naija Fresh Supermarket | lagos | Supermarket | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Naija Radio House | lagos | Lateef Jakande Road, Agidingbi, Ikeja | — | — | — | BUILDING | — | — | P0:broken activity |
| NaijaPetro, Ajah | lagos | Filling station | — | — | — | BUILDING | — | — | P0:broken activity |
| NaijaPetro, Awoyaya | lagos | Filling station | — | — | — | BUILDING | — | — | P0:broken activity |
| NaijaPetro, Bridge End | lagos | Filling station | — | — | — | BUILDING | — | — | P0:broken activity |
| NaijaPetro, Chevron | lagos | Filling station | — | — | — | BUILDING | — | — | P0:broken activity |
| NaijaPetro, Eleko | lagos | Filling station | — | — | — | BUILDING | — | — | P0:broken activity |
| NaijaPetro, Free Zone | lagos | Filling station | — | — | — | BUILDING | — | — | P0:broken activity |
| NaijaPetro, Island | lagos | Filling station | — | — | — | BUILDING | — | — | P0:broken activity |
| NaijaPetro, Lekki | lagos | Filling station | — | — | — | BUILDING | — | — | P0:broken activity |
| NaijaPetro, Mainland | lagos | Filling station | — | — | — | BUILDING | — | — | P0:broken activity |
| National Arts Theatre | lagos | Theatre Avenue, Iganmu | — | — | — | BUILDING | — | — | P0:broken activity |
| National Stadium, Surulere | lagos | Funsho Williams Avenue, Surulere | -36.1,-3763 | Surulere / National Stadium / Ikeja Aviation Corridor · 40 things to do · 20 people here | yes | OPEN_AIR | OPEN_AIR | map-keke | P0:broken activity |
| New Afrika Shrine | lagos | Neruda Road, Agidingbi, Ikeja | — | — | — | BUILDING | — | — | P0:broken activity |
| Nicon Hotel | lagos | Hotel | — | — | — | BUILDING | — | — | P0:broken activity |
| Nike Art Gallery & Cultural Studio | lagos | Nike Art Gallery Road, Ikate, Lekki | — | — | — | BUILDING | — | — | P0:broken activity |
| Oga Sunday Viewing Centre | lagos | Lagos Island expressway stretch (viewing centre) | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Oshodi Transport Interchange | lagos | Bus terminal | — | — | — | BUILDING | — | — | P0:broken activity |
| Polling Unit 001 | lagos | Campbell Street, Lagos Island | — | — | — | BUILDING | — | — | P0:broken activity |
| Port Health · Yellow Card Centre | lagos | Airport Road, Mafoluku | — | — | — | BUILDING | — | — | P0:broken activity |
| Quilox Nightclub | lagos | Victoria Island | — | — | — | BUILDING | — | — | P0:broken activity |
| Redemption Cathedral | lagos | Lagos-Ibadan Expressway corridor (island approach) | — | — | — | BUILDING | — | — | P0:broken activity |
| Sankofa Motors | lagos | Car showroom | — | — | — | BUILDING | — | — | P0:broken activity |
| St. Nicholas Lagos General Hospital | lagos | Lagos Island | 260,49 | Lagos Island Medical District / St. Nicholas Lagos General Hospital / Interior • Lagos Island Medical District / Lagos Island Medical District · 4 things to do · 3 people here | yes | BUILDING | BUILDING | map-keke | P2:UI overlap |
| The Library | lagos | Adetokunbo Ademola Street, Victoria Island | — | — | — | BUILDING | — | — | P0:broken activity |
| The Palms Mall | lagos | Babatunde Jose Road, Lekki Phase 1 | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| University of Lagos (UNILAG) | lagos | Akoka, Yaba | 260,149 | Akoka Campus, Yaba / University of Lagos (UNILAG) / Interior • Akoka Campus, Yaba / Akoka Campus, Yaba · 4 things to do · 3 people here | yes | BUILDING | BUILDING | map-keke | P2:UI overlap |
| Victoria Residence Estate | lagos | Victoria Island | — | — | — | BUILDING | — | — | P0:broken activity |
| Visa & Consular Desk | lagos | Lagos Island consular corridor | — | — | — | BUILDING | — | — | P0:broken activity |
| Abonnema Wharf Marine Terminal | port_harcourt | Abonnema Wharf Road, Port Harcourt Town | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Ada George Commercial Boulevard | port_harcourt | Ada George Road, Rumueme Axis | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Adokiye Amiesimaka Liberation Stadium | port_harcourt | Elelenwo Link Road, Port Harcourt | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Aggrey Road Commercial & Heritage High Street | port_harcourt | Aggrey Road, Port Harcourt Town | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Bonny Island Marine Passenger Jetty | port_harcourt | Bille / Bonny Waterside Terminal, Port Harcourt | — | — | — | BUILDING | — | — | P0:broken activity |
| Borokiri Coastal Wharf & Community | port_harcourt | Borokiri Island End, Port Harcourt Town | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Bundu Waterside Artisan Fish Jetty | port_harcourt | Bundu Waterfront, Port Harcourt Town | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Creek Road Marine Market (Town) | port_harcourt | Creek Road, Port Harcourt Town | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Delta Bank | port_harcourt | Aba Road, D-Line | — | — | — | BUILDING | — | — | P0:broken activity |
| Famous Port Harcourt Bole & Fish Spot | port_harcourt | D-Line, Port Harcourt | — | — | — | BUILDING | — | — | P0:broken activity |
| Federal Passport Office, Port Harcourt | port_harcourt | Old GRA · near Police Command | — | — | — | BUILDING | — | — | P0:broken activity |
| Garrison Roundabout Commercial Junction | port_harcourt | Aba Road & Port Harcourt / Elelenwo Junction | — | — | — | BUILDING | — | — | P0:broken activity |
| Genesis Deluxe Cinema & Entertainment (GRA 2) | port_harcourt | Tombia Street, GRA Phase 2 | — | — | — | BUILDING | — | — | P0:broken activity |
| Hotel Presidential (Old GRA) | port_harcourt | Aba Road & Presidential Junction, Old GRA | — | — | — | BUILDING | — | — | P0:broken activity |
| Isaac Boro Garden Peace Park | port_harcourt | Opposite Mile One Flyover, Aba Road Entrance | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Kidney Island Marine Logistics Terminal | port_harcourt | Dockyard Road / Creek Axis, Port Harcourt | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Mile One International Market (Diobu) | port_harcourt | Ikwerre Road, Diobu, Port Harcourt | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Oil Mill Market (Rumuokwurusi) | port_harcourt | Aba Road & Eleme Flyover Junction, Rumuokwurusi | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Onne Sea Port & Oil & Gas Free Zone | port_harcourt | Onne Industrial Corridor, Port Harcourt | — | — | — | BUILDING | — | — | P0:broken activity |
| Peter Odili Road Waterfront Commercial Strip | port_harcourt | Peter Odili Road, Trans-Amadi Extension | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Port Harcourt Club 1928 (Colonial Heritage) | port_harcourt | Forces Avenue, Old GRA | — | — | — | BUILDING | — | — | P0:broken activity |
| Port Harcourt International Airport (PHC Omagwa) | port_harcourt | Omagwa Aviation Corridor, Port Harcourt | — | — | — | BUILDING | — | — | P0:broken activity |
| Port Harcourt Petroleum Refinery & Tank Farms | port_harcourt | Trans-Amadi Industrial Layout | — | — | — | BUILDING | — | — | P0:broken activity |
| Port Harcourt Pleasure Park (Aba Road) | port_harcourt | Aba Road (Between Bori Camp & Air Force Base) | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Rivers State Government House (Brick House) | port_harcourt | Harley Street / Azikiwe Road, Old GRA | — | — | — | BUILDING | — | — | P0:broken activity |
| Rivers State Police Command | port_harcourt | Port Harcourt | — | — | — | BUILDING | — | — | P0:broken activity |
| Rivers State University (RSU Nkpolu-Oroworukwo) | port_harcourt | Nkpolu-Oroworukwo, Port Harcourt | — | — | — | BUILDING | — | — | P0:broken activity |
| Rumuokoro Flyover Bus Terminal & Junction | port_harcourt | East-West Road & Ikwerre Road Interchange | — | — | — | BUILDING | — | — | P0:broken activity |
| Slaughter Market (Trans-Amadi Abattoir) | port_harcourt | Slaughter Road, Trans-Amadi | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| SPAR Hypermarket & Mall (Azikiwe Road) | port_harcourt | Azikiwe Road, Old GRA / Town Border | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| Trans-Amadi Industrial & Petrochemical Layout | port_harcourt | Trans-Amadi Industrial Layout, Port Harcourt | — | — | — | BUILDING | — | — | P0:broken activity |
| University of Port Harcourt (UNIPORT) | port_harcourt | Choba Boulevard, Port Harcourt | — | — | — | BUILDING | — | — | P0:broken activity |
| University of Port Harcourt Teaching Hospital (UPTH) | port_harcourt | East-West Road, Choba, Port Harcourt | — | — | — | BUILDING | — | — | P0:broken activity |
| Waterlines Motor Park | port_harcourt | Aba Road, D-Line | — | — | — | OPEN_AIR | — | — | P0:broken activity |
| 345 Nightlife | unknown | Wuse 2 · Ademola Crescent · club | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja Bank | unknown | Abuja · bank | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja Bureau | unknown | Abuja · bank | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja Chambers | unknown | Abuja · offices | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja Creek Hotel | unknown | Abuja · hotel | — | — | NO | OPEN_AIR | — | — | _not assessed_ |
| Abuja hotel room | unknown | Abuja · your room | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja hotel room | unknown | Abuja · your room | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja hotel room | unknown | Abuja · your room | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja Market | unknown | Abuja · market | — | — | NO | OPEN_AIR | — | — | _not assessed_ |
| Abuja Microfinance | unknown | Abuja · bank | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja Mini Mart | unknown | Abuja · supermarket | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja National Mosque | unknown | Central Business District · mosque | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja Offices | unknown | Abuja · offices | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja Palace Hotel | unknown | Abuja · hotel | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja Provision Store | unknown | Abuja · supermarket | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja Secretariat | unknown | Abuja · offices | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja Suites | unknown | Abuja · hotel | — | — | NO | BUILDING | — | — | _not assessed_ |
| Abuja Supermarket | unknown | Abuja · supermarket | — | — | NO | BUILDING | — | — | _not assessed_ |
| Amala Shitta | unknown | Surulere · buka | — | — | NO | BUILDING | — | — | _not assessed_ |
| Balogun Market | unknown | Lagos Island · market | — | — | NO | OPEN_AIR | — | — | _not assessed_ |
| Banex Plaza | unknown | Wuse 2 · plaza | — | — | NO | BUILDING | — | — | _not assessed_ |
| Central Bank of Nigeria | unknown | Central Business District · the apex bank | — | — | NO | BUILDING | — | — | _not assessed_ |
| City Park | unknown | Wuse 2 · garden dining | — | — | NO | OPEN_AIR | — | — | _not assessed_ |
| Cubana Lounge | unknown | Wuse 2 · Ademola Crescent · club | — | — | NO | BUILDING | — | — | _not assessed_ |
| Eko Grand Hotel · 2nd floor | unknown | Mainland · hotel | — | — | NO | BUILDING | — | — | _not assessed_ |
| Eko Grand Hotel · your room | unknown | Mainland · hotel | — | — | NO | BUILDING | — | — | _not assessed_ |
| Elegushi Beach | unknown | Lekki · beach | — | — | NO | OPEN_AIR | — | — | _not assessed_ |
| Emab Plaza | unknown | Wuse 2 · plaza | — | — | NO | BUILDING | — | — | _not assessed_ |
| Freedom Park | unknown | Lagos Island · arts | — | — | NO | OPEN_AIR | — | — | _not assessed_ |
| Garden City Lounge | unknown | GRA Phase 2 · Forces Avenue · lounge | — | — | NO | OPEN_AIR | — | — | _not assessed_ |
| Hotel Presidential | unknown | GRA Phase 2 · Forces Avenue · hotel | — | — | NO | BUILDING | — | — | _not assessed_ |
| Hustle & Bustle | unknown | Wuse 2 · Ademola Crescent · club | — | — | NO | BUILDING | — | — | _not assessed_ |
| i-Fitness | unknown | Ikoyi · gym | — | — | NO | BUILDING | — | — | _not assessed_ |
| Ikeja City Mall · Upper level | unknown | Ikeja City Mall · food court, cinema, fun zone | — | — | NO | BUILDING | — | — | _not assessed_ |
| Isaac Boro Park | unknown | Old GRA · park | — | — | NO | OPEN_AIR | — | — | _not assessed_ |
| Ivory Rooftop | unknown | Victoria Island · lounge | — | — | NO | BUILDING | — | — | _not assessed_ |
| Lagos Central Mosque | unknown | Lagos Island · mosque | — | — | NO | BUILDING | — | — | _not assessed_ |
| Lagos Executive Barbershop | unknown | Lagos Island · Broad Street | — | — | NO | BUILDING | — | — | _not assessed_ |
| Lekki Conservation Centre | unknown | Lekki · nature park | — | — | NO | OPEN_AIR | — | — | _not assessed_ |
| Mama Ibinabo's Kitchen | unknown | GRA Phase 2 · Forces Avenue · native soups | — | — | NO | BUILDING | — | — | _not assessed_ |
| Marina Towers | unknown | Marina · offices | — | — | NO | OPEN_AIR | — | — | _not assessed_ |
| Mile 1 Market | unknown | Diobu · market | — | — | NO | OPEN_AIR | — | — | _not assessed_ |
| Millennium Tower | unknown | Central Business District · observation deck | — | — | NO | BUILDING | — | — | _not assessed_ |
| Moscow Underground | unknown | Wuse 2 · Ademola Crescent · club | — | — | NO | BUILDING | — | — | _not assessed_ |
| Naija Radio House | unknown | Ikeja · NaijaFM 99.1 | — | — | NO | BUILDING | — | — | _not assessed_ |
| NaijaPetro Mart, Ikeja | unknown | Filling station · mart | — | — | NO | BUILDING | — | — | _not assessed_ |
| National Assembly | unknown | Three Arms Zone · the legislature | — | — | NO | BUILDING | — | — | _not assessed_ |
| National Christian Centre | unknown | Central Business District · church | — | — | NO | BUILDING | — | — | _not assessed_ |
| National Hospital Abuja | unknown | Garki · hospital | — | — | NO | BUILDING | — | — | _not assessed_ |
| New Afrika Shrine | unknown | Ikeja · Afrobeat | — | — | NO | BUILDING | — | — | _not assessed_ |
| Nicon Hotel · 8th floor | unknown | Lekki toll gate · hotel | — | — | NO | BUILDING | — | — | _not assessed_ |
| Nicon Hotel · presidential suite | unknown | Lekki toll gate · hotel | — | — | NO | BUILDING | — | — | _not assessed_ |
| Nicon Hotel · the pool | unknown | Lekki toll gate · hotel | — | — | NO | BUILDING | — | — | _not assessed_ |
| Nicon Hotel · your room | unknown | Lekki toll gate · hotel | — | — | NO | BUILDING | — | — | _not assessed_ |
| Play Imperial | unknown | Wuse 2 · Ademola Crescent · club | — | — | NO | BUILDING | — | — | _not assessed_ |
| Polling Unit 001 & NIN Centre | unknown | Lagos Island Civic Centre | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt Bank | unknown | Port Harcourt · bank | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt Bureau | unknown | Port Harcourt · bank | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt Chambers | unknown | Port Harcourt · offices | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt Creek Hotel | unknown | Port Harcourt · hotel | — | — | NO | OPEN_AIR | — | — | _not assessed_ |
| Port Harcourt hotel room | unknown | Port Harcourt · your room | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt hotel room | unknown | Port Harcourt · your room | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt hotel room | unknown | Port Harcourt · your room | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt Mall | unknown | Old GRA · mall | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt Market | unknown | Port Harcourt · market | — | — | NO | OPEN_AIR | — | — | _not assessed_ |
| Port Harcourt Microfinance | unknown | Port Harcourt · bank | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt Mini Mart | unknown | Port Harcourt · supermarket | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt Offices | unknown | Port Harcourt · offices | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt Palace Hotel | unknown | Port Harcourt · hotel | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt Provision Store | unknown | Port Harcourt · supermarket | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt Secretariat | unknown | Port Harcourt · offices | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt Suites | unknown | Port Harcourt · hotel | — | — | NO | BUILDING | — | — | _not assessed_ |
| Port Harcourt Supermarket | unknown | Port Harcourt · supermarket | — | — | NO | BUILDING | — | — | _not assessed_ |
| The Library | unknown | Victoria Island · fine dining | — | — | NO | BUILDING | — | — | _not assessed_ |
| The Palms Mall | unknown | Lekki · mall | — | — | NO | BUILDING | — | — | _not assessed_ |
| Transcorp Hilton Abuja | unknown | Maitama · hotel | — | — | NO | BUILDING | — | — | _not assessed_ |
| Trukadero Bowling | unknown | Wuse 2 · bowling and games | — | — | NO | BUILDING | — | — | _not assessed_ |
| Upper Level · Food Court, Duty Free & Viewing Gallery | unknown | Airport · upper level | — | — | NO | BUILDING | — | — | _not assessed_ |
| Your room, Hotel Presidential | unknown | Hotel Presidential · your room | — | — | NO | BUILDING | — | — | _not assessed_ |

## Contact sheets

Compressed labelled sheets live in `docs/audit/sheets/`. Each figure is captioned with the place name; columns are arrival / on-site / overview.

Sheet bytes total: **0.07 MB** (limit 25 MB).

## Severity legend

| Level | Meaning |
|---|---|
| P0 | Blocks trust: wrong place, spawn in solid, audit could not complete a visit that should work |
| P1 | Player is clearly let down: outdoor venue as a box, empty room, wrong seat/bed |
| P2 | Noticeable: UI overlap, walk-through props, staff out of room, blocked activity |
| P3 | Polish: mild clipping/floating |

Audit finished at 01/01/2027, 11:05:11 Africa/Lagos (Africa/Lagos). Results JSON: `docs/audit/worldaudit-results.json`.
