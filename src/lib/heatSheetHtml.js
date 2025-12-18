// Generate HTML for heat sheets that can be printed

const formatTime = (time) => {
  if (!time || time === "-" || time === "") return "NT";
  return String(time);
};

// Generate HTML for a single event's heat sheet
const generateEventHtml = (event, heats, options = {}) => {
  const { round = "Finals" } = options;

  let html = `
    <div class="event-block">
      <div class="event-header">Event ${event.number}  ${event.name || "Unknown Event"}</div>
      <table class="heat-table">
        <thead>
          <tr>
            <th class="lane-col">Lane</th>
            <th class="name-col">Name</th>
            <th class="age-col">Yr</th>
            <th class="team-col">School</th>
            <th class="time-col">Seed Time</th>
          </tr>
        </thead>
        <tbody>
  `;

  // Process each heat
  for (let heatIdx = 0; heatIdx < heats.length; heatIdx++) {
    const heat = heats[heatIdx];
    const heatNum = heatIdx + 1;

    html += `
      <tr class="heat-header-row">
        <td colspan="5">Heat ${heatNum} of ${heats.length} ${round}</td>
      </tr>
    `;

    // Sort entries by lane
    const sortedEntries = [...heat].sort(
      (a, b) => (a.lane || 0) - (b.lane || 0)
    );

    // Output each lane (1-9)
    for (let lane = 1; lane <= 9; lane++) {
      const entry = sortedEntries.find((e) => Number(e.lane) === lane);
      if (entry) {
        const name =
          entry.athleteName ||
          entry.name ||
          `${entry.firstName || ""} ${entry.lastName || ""}`.trim() ||
          "";
        const age = entry.age || "";
        const team = entry.team || entry.teamCode || entry.teamName || "";
        const seedTime = formatTime(entry.seedTime || entry.prelimTime);

        html += `
          <tr>
            <td class="lane-col">${lane}</td>
            <td class="name-col">${name}</td>
            <td class="age-col">${age}</td>
            <td class="team-col">${team}</td>
            <td class="time-col">${seedTime}</td>
          </tr>
        `;
      } else {
        html += `
          <tr>
            <td class="lane-col">${lane}</td>
            <td class="name-col"></td>
            <td class="age-col"></td>
            <td class="team-col"></td>
            <td class="time-col"></td>
          </tr>
        `;
      }
    }
  }

  html += `
        </tbody>
      </table>
    </div>
  `;

  return html;
};

// Generate full HTML document for heat sheets
export const generateHeatSheetHtml = (meet, eventsWithHeats, options = {}) => {
  const meetName = meet?.name || "Swim Meet";
  const dateStr = new Date().toLocaleDateString();

  // Generate event blocks - pair them up for two-column layout
  let eventsHtml = '<div class="events-container">';

  for (let i = 0; i < eventsWithHeats.length; i += 2) {
    const leftEvent = eventsWithHeats[i];
    const rightEvent = eventsWithHeats[i + 1];

    eventsHtml += '<div class="event-row">';
    eventsHtml += '<div class="event-column">';
    eventsHtml += generateEventHtml(leftEvent.event, leftEvent.heats, options);
    eventsHtml += "</div>";

    if (rightEvent) {
      eventsHtml += '<div class="event-column">';
      eventsHtml += generateEventHtml(
        rightEvent.event,
        rightEvent.heats,
        options
      );
      eventsHtml += "</div>";
    }

    eventsHtml += "</div>";
  }

  eventsHtml += "</div>";

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${meetName} - Heat Sheets</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    
    body {
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 11px;
      line-height: 1.3;
      padding: 10px;
      background: #f5f5f5;
    }
    
    .no-print {
      position: fixed;
      top: 10px;
      right: 10px;
      z-index: 1000;
    }
    
    .print-btn {
      background: #2563eb;
      color: white;
      border: none;
      padding: 10px 24px;
      font-size: 14px;
      font-weight: 600;
      border-radius: 6px;
      cursor: pointer;
      box-shadow: 0 2px 4px rgba(0,0,0,0.2);
    }
    
    .print-btn:hover {
      background: #1d4ed8;
    }
    
    .page-header {
      text-align: center;
      margin-bottom: 15px;
      padding: 10px;
      background: white;
      border-radius: 6px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
    
    .page-header h1 {
      font-size: 18px;
      font-weight: bold;
      margin-bottom: 4px;
    }
    
    .page-header .subtitle {
      font-size: 12px;
      color: #666;
    }
    
    .events-container {
      background: white;
      padding: 15px;
      border-radius: 6px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
    
    .event-row {
      display: flex;
      gap: 20px;
      margin-bottom: 20px;
      page-break-inside: avoid;
    }
    
    .event-column {
      flex: 1;
      min-width: 0;
    }
    
    .event-block {
      border: 1px solid #ddd;
      border-radius: 4px;
      overflow: hidden;
    }
    
    .event-header {
      background: #f0f0f0;
      padding: 6px 10px;
      font-weight: bold;
      font-size: 12px;
      border-bottom: 1px solid #ddd;
    }
    
    .heat-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 10px;
    }
    
    .heat-table th {
      background: #f8f8f8;
      padding: 4px 6px;
      text-align: left;
      font-weight: 600;
      border-bottom: 1px solid #ddd;
    }
    
    .heat-table td {
      padding: 3px 6px;
      border-bottom: 1px solid #eee;
    }
    
    .heat-header-row td {
      background: #e8e8e8;
      font-weight: 600;
      padding: 4px 6px;
    }
    
    .lane-col { width: 35px; text-align: center; }
    .name-col { width: auto; }
    .age-col { width: 30px; text-align: center; }
    .team-col { width: 60px; }
    .time-col { width: 70px; text-align: right; font-family: monospace; }
    
    .footer {
      text-align: center;
      margin-top: 15px;
      font-size: 10px;
      color: #888;
    }
    
    @media print {
      body {
        background: white;
        padding: 0;
      }
      
      .no-print {
        display: none !important;
      }
      
      .page-header {
        box-shadow: none;
        border-bottom: 2px solid #000;
        border-radius: 0;
      }
      
      .events-container {
        box-shadow: none;
        padding: 0;
      }
      
      .event-row {
        page-break-inside: avoid;
      }
      
      .event-block {
        border: 1px solid #000;
      }
    }
    
    @page {
      size: letter;
      margin: 0.5in;
    }
  </style>
</head>
<body>
  <div class="no-print">
    <button class="print-btn" onclick="window.print()">🖨️ Print</button>
  </div>
  
  <div class="page-header">
    <h1>${meetName}</h1>
    <div class="subtitle">Meet Program - ${dateStr}</div>
  </div>
  
  ${eventsHtml}
  
  <div class="footer">
    Generated by MeetForge - ${dateStr}
  </div>
</body>
</html>
  `;

  return html;
};

// Generate HTML for a single event
export const generateSingleEventHtml = (meet, event, heats, options = {}) => {
  return generateHeatSheetHtml(meet, [{ event, heats }], options);
};
