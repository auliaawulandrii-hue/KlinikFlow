import { RefreshCw, Download } from 'lucide-react'

export default function ReportPage({ pageError, reportKind, setReportKind, fetchReport, loadingReport, handleExportReport, exporting, report }) {
  return (
    <>

      <section className="welcome-section">
        <div>
          <span className="welcome-label">ANALYTICS</span>
          <h2>Laporan Klinik</h2>

          <p>
            Statistik dan ringkasan aktivitas sistem.
          </p>
        </div>
      </section>

      <section className="content-card">

        <div className="card-header">
          <div>
            <h3>Filter Laporan</h3>
            <p>Pilih jenis laporan yang ingin ditampilkan.</p>
          </div>
        </div>

        {pageError && (
          <p className="error-message">{pageError}</p>
        )}

        <div className="form-group">
          <label htmlFor="report-kind">Jenis Laporan</label>

          <select
            id="report-kind"
            value={reportKind}
            onChange={(event) => {
              setReportKind(event.target.value)
              fetchReport(event.target.value)
            }}
          >
            <option value="status">Status</option>
            <option value="success">Success</option>
            <option value="errors">Errors</option>
          </select>
        </div>

        <div className="form-actions">

          <button
            className="primary-button"
            type="button"
            onClick={() => fetchReport(reportKind)}
            disabled={loadingReport}
          >
            <RefreshCw size={16} />
            {loadingReport ? 'Memuat...' : 'Tampilkan Laporan'}
          </button>

          <button
            className="cancel-button"
            type="button"
            onClick={handleExportReport}
            disabled={exporting}
          >
            <Download size={16} />
            {exporting ? 'Mengekspor...' : 'Ekspor CSV'}
          </button>

        </div>

      </section>

      <section className="content-card report-result">

        <div className="card-header">
          <div>
            <h3>Hasil Laporan</h3>
            <p>Respons laporan yang dikirim backend.</p>
          </div>
        </div>

        {loadingReport ? (
          <p>Memuat laporan...</p>
        ) : report ? (
          <pre className="report-json">
            {JSON.stringify(report, null, 2)}
          </pre>
        ) : (
          <p>Belum ada laporan yang dimuat.</p>
        )}

      </section>

    </>
  )
}
