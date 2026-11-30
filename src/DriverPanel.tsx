import { useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router'
import { CircleMarker, MapContainer, TileLayer } from 'react-leaflet'
import {
  advanceDriverJob,
  driverActiveJob,
  driverStep,
  reportDriverBreakdown,
  reportDriverRepair,
} from './driverActions'
import {
  dateKey, driverVehicle, field, jobStatusLabels, vehicleStatus, vehicleStatusLabels,
  type Job, type OfficeData, type OrderRow,
} from './operations'
import 'leaflet/dist/leaflet.css'
import './DriverPanel.css'

const format = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 9 })
const formatDate = new Intl.DateTimeFormat('tr-TR', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Istanbul',
})
const sessionKey = 'kirmatas-demo-driver'
const menu = [
  { label: 'Görevler', to: '/sofor', icon: 'M8 5H5v16h14V5h-3M8 3h8v5H8zM8 12h8M8 16h6' },
  { label: 'Harita', to: '/sofor/harita', icon: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z' },
  { label: 'Profil', to: '/sofor/profil', icon: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2' },
]

function savedDriver() {
  try {
    return Number(sessionStorage.getItem(sessionKey))
  } catch {
    return 0
  }
}

function isToday(time?: string) {
  return time ? dateKey(new Date(time)) === dateKey() : false
}

function jobUrl(job: Job) {
  return `/sofor/gorev/${job.id}`
}

function amount(value?: number) {
  return value === undefined ? '—' : `${format.format(value)} m³`
}

function jobType(job: Job) {
  return job.type === 'PUMP' ? 'Pompa' : 'Mikser'
}

function Status({ job }: { job: Job }) {
  return <span className={`driver-badge driver-badge-${job.status}`}>{jobStatusLabels[job.status]}</span>
}

function JobFacts({ job, order }: { job: Job; order?: OrderRow }) {
  return (
    <dl className="driver-facts">
      <div><dt>Müşteri</dt><dd>{order?.customer || '—'}</dd></div>
      <div><dt>Talep No</dt><dd>{job.orderNumber}</dd></div>
      <div><dt>Araç</dt><dd>{job.plateNumber} · {jobType(job)}</dd></div>
      {job.type === 'MIXER' && (
        <>
          <div><dt>Beton Sınıfı</dt><dd>{order?.concrete || '—'}</dd></div>
          <div><dt>Planlanan Miktar</dt><dd>{amount(job.plannedQuantity)}</dd></div>
        </>
      )}
      <div><dt>Teslim Saati</dt><dd>{order?.time || '—'}</dd></div>
      <div><dt>Adres</dt><dd>{order?.details?.address || 'Adres eklenmemiş'}</dd></div>
      {order?.details?.notes && <div><dt>Açıklama</dt><dd>{order.details.notes}</dd></div>}
    </dl>
  )
}

function CallCustomer({ order }: { order?: OrderRow }) {
  const phone = order?.details?.phone.replace(/[^\d+]/g, '')
  return phone && /\d/.test(phone)
    ? <a className="driver-button driver-secondary" href={`tel:${phone}`}>Müşteriyi Ara</a>
    : null
}

function DriverHome({ data, driverId }: { data: OfficeData; driverId: number }) {
  const job = driverActiveJob(data, driverId)
  const order = data.orders.find((item) => item.number === job?.orderNumber)
  const todayJobs = data.jobs.filter((item) => item.driverId === driverId &&
    (isToday(item.history[0]?.at) || isToday(item.completedAt ?? item.history.at(-1)?.at) ||
      data.orders.some((record) => record.number === item.orderNumber &&
        record.details?.date.split('.').reverse().join('-') === dateKey())))
  const done = todayJobs.filter((item) => item.status === 'COMPLETED' && isToday(item.completedAt ?? item.history.at(-1)?.at))
  const todayDelivered = data.jobs.filter((item) => item.driverId === driverId && isToday(item.deliveredAt))
    .reduce((total, item) => total + (item.deliveredQuantity ?? 0), 0)

  return (
    <>
      <dl className="driver-stats" aria-label="Bugünkü görev özeti">
        <div><dt>Bugünkü Görev</dt><dd>{todayJobs.length}</dd></div>
        <div><dt>Tamamlandı</dt><dd>{done.length}</dd></div>
        <div><dt>Aktif</dt><dd>{job ? 1 : 0}</dd></div>
      </dl>
      <section className="driver-card">
        <div className="driver-card-heading driver-card-bar">
          <h2>Şu Anki Görev</h2>
          {job && <Status job={job} />}
        </div>
        {job ? (
          <div className="driver-card-body">
            <JobFacts job={job} order={order} />
            <div className="driver-actions">
              <Link className="driver-button" to={jobUrl(job)}>Sevkiyat Detayını Aç <span aria-hidden="true">›</span></Link>
              <CallCustomer order={order} />
            </div>
          </div>
        ) : <p className="driver-card-body driver-muted">Şu anda atanmış bir görevin yok.</p>}
      </section>
      <div className="driver-summary">
        <span>Bugün teslim edilen <strong>{amount(todayDelivered)}</strong></span>
        <Link to="/sofor/gecmis">Görev Geçmişi <span aria-hidden="true">›</span></Link>
      </div>
    </>
  )
}

function DriverJob({ data, driverId, onChange }: ChangeProps) {
  const { jobId } = useParams()
  const [feedback, setFeedback] = useState<{ text: string; error: boolean }>()
  const job = data.jobs.find((item) => item.id === jobId && item.driverId === driverId)
  if (!job) return <Empty message="Görev bulunamadı." />

  const selectedJob = job
  const order = data.orders.find((item) => item.number === job.orderNumber)
  const step = driverStep(data, job, driverId)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    try {
      const next = advanceDriverJob(data, driverId, selectedJob.id, selectedJob.status, {
        quantity: field(values, 'quantity'),
        notes: field(values, 'notes'),
      })
      onChange(next)
      setFeedback({ text: step?.message ?? 'İşlem kaydedildi.', error: false })
    } catch (error) {
      setFeedback({ text: error instanceof Error ? error.message : 'İşlem kaydedilemedi.', error: true })
    }
  }

  return (
    <>
      <Link className="driver-back" to="/sofor">‹ Görevler</Link>
      <section className="driver-card">
        <div className="driver-card-heading driver-card-bar">
          <h2>{job.orderNumber}</h2>
          <Status job={job} />
        </div>
        <div className="driver-card-body">
          <JobFacts job={job} order={order} />
          {job.type === 'MIXER' && (
            <dl className="driver-quantity">
              <div><dt>Yüklenen Miktar</dt><dd>{amount(job.loadedQuantity)}</dd></div>
              <div><dt>Teslim Edilen</dt><dd>{amount(job.deliveredQuantity)}</dd></div>
            </dl>
          )}
          {step && (
            <form key={job.status} className="driver-form" onSubmit={submit}>
              {step.next === 'DELIVERED' && (
                <>
                  <label>Teslim Edilen Miktar (m³)
                    <input name="quantity" type="number" inputMode="decimal" step="any"
                      min="0" max={job.loadedQuantity} required />
                  </label>
                  <label>Teslimat Notu <textarea name="notes" rows={2} /></label>
                </>
              )}
              <button className="driver-button" type="submit">{step.label}</button>
            </form>
          )}
          {!step && job.status === 'AT_PLANT' && order?.status !== 'CANCELLED' && (
            <p className="driver-notice">Operasyon dolum kaydını girdiğinde yola çıkış işlemi açılır.</p>
          )}
          {order?.status === 'CANCELLED' && job.status !== 'COMPLETED' && (
            <p className="driver-notice">Talep iptal edildi. {order.cancelReason}
              {job.status !== 'CANCELLED' && ' Fiziksel kapanış için operasyonla iletişime geç.'}
            </p>
          )}
          {job.status === 'INTERRUPTED' && order?.status !== 'CANCELLED' && (
            <p className="driver-notice">Görev kesintiye uğradı. Devam işlemini operasyon yönetir.</p>
          )}
          {feedback && <p className="driver-notice" role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
          <div className="driver-actions">
            <CallCustomer order={order} />
            {job.id === driverActiveJob(data, driverId)?.id && order?.details?.address && (
              <Link className="driver-button driver-secondary" to="/sofor/harita">Haritada Gör</Link>
            )}
          </div>
        </div>
      </section>
      <section className="driver-card driver-card-body">
        <h2>Görev Hareketleri</h2>
        <ol className="driver-timeline">
          {[...job.history].reverse().map((item, index) => (
            <li key={`${item.at}-${index}`}><strong>{item.text}</strong><time dateTime={item.at}>{formatDate.format(new Date(item.at))}</time></li>
          ))}
        </ol>
      </section>
    </>
  )
}

function DriverMap({ data, driverId }: { data: OfficeData; driverId: number }) {
  const job = driverActiveJob(data, driverId)
  const details = data.orders.find((order) => order.number === job?.orderNumber)?.details
  if (!details) return <Empty message="Aktif görev için teslimat konumu bulunamadı." />
  const { latitude, longitude, address } = details
  const valid = Number.isFinite(latitude) && Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180

  return (
    <section className="driver-card driver-card-body">
      <h2>Teslimat Konumu</h2>
      <p>{address || 'Adres eklenmemiş.'}</p>
      {valid && (
        <>
          <MapContainer key={`${latitude},${longitude}`} className="driver-map"
            center={[latitude, longitude]} zoom={15} scrollWheelZoom={false}>
            <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
            <CircleMarker center={[latitude, longitude]} radius={10} />
          </MapContainer>
          <a className="driver-button" target="_blank" rel="noreferrer"
            href={`https://www.google.com/maps/dir/?api=1&destination=${latitude}%2C${longitude}`}>Yol Tarifi Al</a>
        </>
      )}
    </section>
  )
}

function DriverHistory({ data, driverId }: { data: OfficeData; driverId: number }) {
  const jobs = data.jobs.filter((job) => job.driverId === driverId &&
    (job.status === 'COMPLETED' || job.status === 'CANCELLED'))
    .sort((a, b) => (b.history.at(-1)?.at ?? '').localeCompare(a.history.at(-1)?.at ?? ''))
  if (!jobs.length) return <Empty message="Henüz tamamlanan veya iptal edilen görev yok." />
  return (
    <ul className="driver-history">
      {jobs.map((job) => (
        <li key={job.id}>
          <Link className="driver-card driver-history-row" to={jobUrl(job)}>
            <span><strong>{job.orderNumber}</strong><small>{job.plateNumber} · {jobType(job)}</small></span>
            <Status job={job} />
          </Link>
        </li>
      ))}
    </ul>
  )
}

type ChangeProps = { data: OfficeData; driverId: number; onChange: (data: OfficeData) => void }

function DriverFaults({ data, driverId, onChange }: ChangeProps) {
  const [feedback, setFeedback] = useState<{ text: string; error: boolean }>()
  const vehicle = driverVehicle(data, driverId)
  const faults = data.breakdowns.filter((item) => item.reportedByDriverId === driverId ||
    (item.vehicleId === vehicle?.id && item.status !== 'CLOSED'))

  function submit(event: FormEvent<HTMLFormElement>, faultId?: string) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    try {
      const next = faultId
        ? reportDriverRepair(data, driverId, faultId, field(values, 'notes'))
        : reportDriverBreakdown(data, driverId, field(values, 'description'))
      onChange(next)
      form.reset()
      setFeedback({ text: faultId ? 'Onarım bildirimi ofis onayına gönderildi.' : 'Arıza kaydedildi.', error: false })
    } catch (error) {
      setFeedback({ text: error instanceof Error ? error.message : 'Bildirim kaydedilemedi.', error: true })
    }
  }

  return (
    <>
      <section className="driver-card driver-card-body">
        <h2>Arıza Bildir</h2>
        {vehicle?.active ? (
          <form className="driver-form" onSubmit={submit}>
            <label>Arıza Açıklaması
              <textarea name="description" rows={3} required />
            </label>
            <button className="driver-button driver-danger" type="submit">Arızayı Bildir</button>
          </form>
        ) : <p className="driver-muted">Bildirim için aktif bir araç atanmış olmalı.</p>}
        {feedback && <p className="driver-notice" role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
      </section>
      <section className="driver-card driver-card-body">
        <h2>Arıza Kayıtları</h2>
        {!faults.length && <p className="driver-muted">Henüz arıza kaydı yok.</p>}
        {faults.map((fault) => (
          <article key={fault.id} className="driver-fault">
            <h3>{fault.description}</h3>
            <p className="driver-muted">
              {data.vehicles.find((item) => item.id === fault.vehicleId)?.plateNumber} ·{' '}
              {fault.status === 'CLOSED' ? 'Kapatıldı' : fault.status === 'REPAIR_REPORTED' ? 'Ofis Onayı Bekliyor' : 'Açık'}
            </p>
            {fault.repairNotes && <p>{fault.repairNotes}</p>}
            {fault.decision && <p>{fault.decision}</p>}
            {fault.status === 'REPORTED' && fault.vehicleId === vehicle?.id && (
              <form className="driver-form" onSubmit={(event) => submit(event, fault.id)}>
                <label>Onarım Notu <textarea name="notes" rows={2} required /></label>
                <button className="driver-button driver-secondary" type="submit">Onarımı Bildir</button>
              </form>
            )}
          </article>
        ))}
      </section>
    </>
  )
}

function Empty({ message }: { message: string }) {
  return <section className="driver-card driver-card-body"><p>{message}</p><Link to="/sofor">Görevlere Dön</Link></section>
}

export default function DriverPanel({ data, onChange, storageError }: {
  data: OfficeData
  onChange: (data: OfficeData) => void
  storageError: boolean
}) {
  const navigate = useNavigate()
  const drivers = data.drivers.filter((driver) => driver.active)
  const [selectedDriver, setSelectedDriver] = useState(() => savedDriver() ||
    drivers.find((item) => driverActiveJob(data, item.id))?.id || drivers[0]?.id)
  const driver = drivers.find((item) => item.id === selectedDriver) ?? drivers[0]
  const vehicle = driver && driverVehicle(data, driver.id)
  const initials = driver?.name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('')
  const driverId = driver?.id
  const changeProps = { data, driverId: driverId ?? 0, onChange }

  useEffect(() => {
    if (driverId === undefined) return
    try {
      sessionStorage.setItem(sessionKey, String(driverId))
    } catch {
      // The driver selection still works for the open panel.
    }
  }, [driverId])

  return (
    <div className="driver-shell">
      <header className="driver-header">
        <div className="driver-header-inner">
          <div className="driver-header-row">
            <Link className="driver-brand" to="/sofor">
              <img src="/favicon.svg" width="42" height="42" alt="" />
              <span><strong>KIRMATAŞ</strong><small>HAZIR BETON</small></span>
            </Link>
            <Link className="driver-office" to="/">Operasyon Paneli</Link>
          </div>
          <Routes>
            <Route index element={<h1>Bugünkü Görevlerim</h1>} />
            <Route path="gorev/:jobId" element={<h1>Sevkiyat Detayı</h1>} />
            <Route path="harita" element={<h1>Harita</h1>} />
            <Route path="profil" element={<h1>Profil</h1>} />
            <Route path="ariza" element={<h1>Arıza ve Onarım</h1>} />
            <Route path="gecmis" element={<h1>Görev Geçmişi</h1>} />
            <Route path="*" element={<h1>Şoför Paneli</h1>} />
          </Routes>
        </div>
      </header>
      <main className="driver-main" key={driver?.id}>
        <section className="driver-card driver-identity" aria-label="Şoför ve araç">
          <div className="driver-avatar" aria-hidden="true">{initials || '—'}</div>
          <div className="driver-identity-text">
            <strong>{driver?.name ?? 'Aktif şoför yok'}</strong>
            <span>{vehicle ? `${vehicle.plateNumber} · ${vehicle.type === 'PUMP' ? 'Pompa' : 'Mikser'}` : 'Araç atanmadı'}</span>
          </div>
          {driver && (
            <label className="driver-switch">
              Deneme Şoförü
              <select value={driver.id} onChange={(event) => {
                setSelectedDriver(Number(event.target.value))
                navigate('/sofor')
              }}>
                {drivers.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select>
            </label>
          )}
        </section>
        {storageError && <p className="driver-notice" role="alert">Tarayıcı kaydı yapılamadı. Değişiklikler bu sayfada tutuluyor.</p>}
        {!driver ? <p className="driver-notice">Operasyon panelinden aktif bir şoför ekleyebilirsin.</p> : (
          <Routes>
            <Route index element={<DriverHome data={data} driverId={driver.id} />} />
            <Route path="gorev/:jobId" element={<DriverJob {...changeProps} />} />
            <Route path="harita" element={<DriverMap data={data} driverId={driver.id} />} />
            <Route path="gecmis" element={<DriverHistory data={data} driverId={driver.id} />} />
            <Route path="ariza" element={<DriverFaults {...changeProps} />} />
            <Route path="profil" element={
              <section className="driver-card driver-card-body">
                <h2>Araç ve İletişim</h2>
                <dl className="driver-facts">
                  <div><dt>Telefon</dt><dd>{driver.phone || '—'}</dd></div>
                  <div><dt>Araç Durumu</dt><dd>{vehicle ? vehicleStatusLabels[vehicleStatus(data, vehicle)] : 'Araç atanmadı'}</dd></div>
                </dl>
                <div className="driver-actions">
                  <Link className="driver-button driver-secondary" to="/sofor/ariza">Arıza ve Onarım</Link>
                  <Link className="driver-button driver-secondary" to="/sofor/gecmis">Görev Geçmişi</Link>
                </div>
              </section>
            } />
            <Route path="*" element={<Empty message="Sayfa bulunamadı." />} />
          </Routes>
        )}
      </main>
      <nav className="driver-nav" aria-label="Şoför menüsü">
        {menu.map(({ label, to, icon }) => (
          <NavLink key={to} to={to} end>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"
              fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={icon} />
            </svg>
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
