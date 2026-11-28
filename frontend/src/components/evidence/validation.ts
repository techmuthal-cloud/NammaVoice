const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
const maximumSize = 5 * 1024 * 1024

export const acceptedPhotoTypes = allowedTypes.join(',')

export async function validatePhoto(file: File) {
  if (!allowedTypes.includes(file.type)) return 'invalidType'
  if (file.size === 0) return 'invalidImage'
  if (file.size > maximumSize) return 'invalidSize'

  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
  } catch {
    return 'invalidImage'
  } finally {
    URL.revokeObjectURL(url)
  }
}
