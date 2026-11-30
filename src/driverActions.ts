import { reportBreakdown, saveJobs } from './officeActions'
import {
  driverVehicle,
  event,
  isActive,
  vehicleStatus,
  type Job,
  type JobStatus,
  type OfficeData,
} from './operations'

type Step = { next: JobStatus; label: string; message: string }

const depart: Step = { next: 'ON_THE_WAY', label: 'Yola Çıktım', message: 'Araç yola çıktı.' }
const arrive: Step = { next: 'AT_SITE', label: 'Şantiyeye Vardım', message: 'Araç şantiyeye vardı.' }
const returnStep: Step = { next: 'RETURNING', label: 'Dönüşe Başladım', message: 'Dönüş başladı.' }
const complete: Step = { next: 'COMPLETED', label: 'Görevi Tamamla', message: 'Görev tamamlandı.' }

const steps: Record<Job['type'], Partial<Record<JobStatus, Step>>> = {
  MIXER: {
    ASSIGNED: { next: 'AT_PLANT', label: 'Tesisteyim', message: 'Araç tesise vardı.' },
    LOADED: depart,
    ON_THE_WAY: arrive,
    AT_SITE: { next: 'DELIVERED', label: 'Teslimatı Kaydet', message: 'Teslimat kaydedildi.' },
    DELIVERED: returnStep,
    RETURNING: complete,
  },
  PUMP: {
    ASSIGNED: depart,
    ON_THE_WAY: arrive,
    AT_SITE: { next: 'PUMPING', label: 'Hizmeti Başlat', message: 'Pompa hizmeti başladı.' },
    PUMPING: { next: 'SERVICE_FINISHED', label: 'Hizmeti Bitir', message: 'Pompa hizmeti bitti.' },
    SERVICE_FINISHED: returnStep,
    RETURNING: complete,
  },
}

function activeDriver(data: OfficeData, driverId: number) {
  return data.drivers.some((driver) => driver.id === driverId && driver.active)
}

export function driverStep(data: OfficeData, job: Job, driverId: number) {
  const order = data.orders.find((item) => item.number === job.orderNumber)
  if (!order || order.status === 'CANCELLED' || job.driverId !== driverId || !activeDriver(data, driverId))
    return undefined

  const vehicle = driverVehicle(data, driverId)
  if (!vehicle || vehicle.id !== job.vehicleId) return undefined
  const status = vehicleStatus(data, vehicle)
  return status === 'BUSY' || status === 'RESERVED' ? steps[job.type][job.status] : undefined
}

export function advanceDriverJob(
  data: OfficeData,
  driverId: number,
  jobId: string,
  expectedStatus: JobStatus,
  delivery?: { quantity: string; notes: string },
) {
  const job = data.jobs.find((item) => item.id === jobId)
  const step = job && driverStep(data, job, driverId)
  if (!job || job.status !== expectedStatus || !step)
    throw new Error('Görev durumu değişti veya bu işlem şu anda kullanılamıyor.')

  const entry = event(step.message)
  const changes: Partial<Job> = { status: step.next }
  if (step.next === 'DELIVERED') {
    const amount = Number(delivery?.quantity)
    if (
      !delivery?.quantity.trim() || !Number.isFinite(amount) || amount < 0 ||
      job.loadedQuantity === undefined || amount > job.loadedQuantity
    ) {
      throw new Error('Teslim edilen miktar 0 ile yüklenen miktar arasında olmalı.')
    }
    changes.deliveredQuantity = amount
    changes.deliveredAt = entry.at
    entry.text = `${amount} m³ teslim edildi.`
    if (delivery.notes.trim()) entry.text += ` Not: ${delivery.notes.trim()}`
  }
  if (step.next === 'COMPLETED') changes.completedAt = entry.at

  const jobs = data.jobs.map((item) =>
    item.id === jobId ? { ...item, ...changes, history: [...item.history, entry] } : item,
  )
  return saveJobs(data, jobs, job.orderNumber, `${job.plateNumber}: ${entry.text}`)
}

export function reportDriverBreakdown(data: OfficeData, driverId: number, description: string) {
  const vehicle = driverVehicle(data, driverId)
  if (!activeDriver(data, driverId) || !vehicle?.active)
    throw new Error('Arıza bildirimi için aktif bir araç atanmış olmalı.')
  if (!description.trim()) throw new Error('Arıza açıklaması zorunludur.')

  return reportBreakdown(data, vehicle.id, description.trim(), driverId)
}

export function reportDriverRepair(
  data: OfficeData,
  driverId: number,
  faultId: string,
  notes: string,
): OfficeData {
  const vehicle = driverVehicle(data, driverId)
  const fault = data.breakdowns.find((item) => item.id === faultId)
  if (!activeDriver(data, driverId) || !vehicle || !fault || fault.vehicleId !== vehicle.id || fault.status !== 'REPORTED')
    throw new Error('Bu arıza için onarım bildirimi gönderilemiyor.')
  if (!notes.trim()) throw new Error('Onarım notu zorunludur.')
  return {
    ...data,
    breakdowns: data.breakdowns.map((item) => item.id === faultId
      ? { ...item, status: 'REPAIR_REPORTED', repairNotes: notes.trim(), decision: undefined }
      : item),
  }
}

export function driverActiveJob(data: OfficeData, driverId: number) {
  return data.jobs.find((job) => job.driverId === driverId && isActive(job))
}
