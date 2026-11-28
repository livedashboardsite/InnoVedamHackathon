        <div className="flex gap-3">
          {/* ... existing search and filter inputs ... */}
          
          <button 
            onClick={() => {
              // Create CSV string
              const headers = "Case ID,Variant,Status,Elapsed (mins),Longest Wait (mins)\n";
              const csvData = filteredCases.map(c => `${c.id},${c.variant},${c.status},${c.elapsed_minutes},${c.longest_wait_minutes}`).join("\n");
              const blob = new Blob([headers + csvData], { type: 'text/csv' });
              const url = window.URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `Process_Report_${domain}.csv`;
              a.click();
            }}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
          >
            <Download size={16} /> Export CSV
          </button>
        </div>