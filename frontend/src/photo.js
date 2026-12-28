// 배포한 서버(Vercel)는 요청 하나를 4.5MB까지만 받아서, 큰 사진은 보내기 전에 줄인다

const MAX_BYTES = 4 * 1024 * 1024
const LONG_SIDES = [3000, 2400, 1800] // 큰 것부터 시도해 글자를 되도록 선명하게 남긴다

export async function fitPhoto(file) {
  // 서버는 JPG와 PNG만 읽어서, WEBP는 크기와 상관없이 JPG로 바꾼다
  if (file.size <= MAX_BYTES && file.type !== 'image/webp') return file

  const image = await createImageBitmap(file).catch(() => {
    throw new Error('사진을 열지 못했어요. JPG나 PNG 사진으로 다시 올려주세요.')
  })
  try {
    for (const side of LONG_SIDES) {
      const scale = Math.min(1, side / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      const context = canvas.getContext('2d')
      context.fillStyle = '#fff' // 투명한 PNG가 검게 바뀌지 않게
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
      if (blob && blob.size <= MAX_BYTES) return new File([blob], 'photo.jpg', { type: 'image/jpeg' })
    }
  } finally {
    image.close()
  }
  throw new Error('사진이 너무 커요. 크기를 줄여 다시 올려주세요.')
}
