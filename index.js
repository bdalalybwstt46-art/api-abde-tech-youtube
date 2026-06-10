import express from 'express'
import cors from 'cors'
import YTDlpWrap from 'yt-dlp-wrap'

const app = express()
const ytDlp = new YTDlpWrap()
const PORT = process.env.PORT || 3000

app.use(cors())
app.use(express.json())

// ================== GET INFO ==================
async function getVideoInfo(url) {
  const info = await ytDlp.getVideoInfo(url)
  return info
}

// ================== MP3 ==================
app.get('/api/yt/mp3', async (req, res) => {
  try {
    const { url } = req.query
    if (!url) return res.status(400).json({ error: 'url مطلوب' })

    const info = await getVideoInfo(url)

    // جيب أفضل رابط صوت
    const audioFormat = info.formats
      ?.filter(f => f.acodec !== 'none' && f.vcodec === 'none')
      ?.sort((a, b) => (b.abr || 0) - (a.abr || 0))?.[0]

    if (!audioFormat?.url) return res.status(404).json({ error: 'ما لقيتش رابط الصوت' })

    return res.json({
      status: true,
      title: info.title,
      author: info.uploader,
      thumbnail: info.thumbnail,
      duration: info.duration,
      url: audioFormat.url
    })

  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})

// ================== MP4 ==================
app.get('/api/yt/mp4', async (req, res) => {
  try {
    const { url, quality = '720' } = req.query
    if (!url) return res.status(400).json({ error: 'url مطلوب' })

    const info = await getVideoInfo(url)

    // جيب أفضل رابط فيديو
    const videoFormat = info.formats
      ?.filter(f => f.vcodec !== 'none' && f.acodec !== 'none' && f.ext === 'mp4')
      ?.sort((a, b) => (b.height || 0) - (a.height || 0))
      ?.find(f => f.height <= parseInt(quality)) 
      || info.formats?.filter(f => f.ext === 'mp4')?.[0]

    if (!videoFormat?.url) return res.status(404).json({ error: 'ما لقيتش رابط الفيديو' })

    return res.json({
      status: true,
      title: info.title,
      author: info.uploader,
      thumbnail: info.thumbnail,
      duration: info.duration,
      quality: `${videoFormat.height}p`,
      url: videoFormat.url
    })

  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})

// ================== SEARCH ==================
app.get('/api/yt/search', async (req, res) => {
  try {
    const { q, limit = 10 } = req.query
    if (!q) return res.status(400).json({ error: 'q مطلوب' })

    const results = await ytDlp.execPromise([
      `ytsearch${limit}:${q}`,
      '--dump-json',
      '--flat-playlist',
      '--no-warnings'
    ])

    const videos = results.trim().split('\n').map(line => {
      try {
        const v = JSON.parse(line)
        return {
          title: v.title,
          url: `https://www.youtube.com/watch?v=${v.id}`,
          videoId: v.id,
          thumbnail: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
          duration: v.duration,
          views: v.view_count,
          author: v.uploader
        }
      } catch { return null }
    }).filter(Boolean)

    return res.json({ status: true, results: videos })

  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})

// ================== HOME ==================
app.get('/', (req, res) => {
  res.json({
    name: 'qaad-api',
    version: '1.0.0',
    endpoints: [
      'GET /api/yt/mp3?url=YOUTUBE_URL',
      'GET /api/yt/mp4?url=YOUTUBE_URL&quality=720',
      'GET /api/yt/search?q=QUERY&limit=10'
    ]
  })
})

app.listen(PORT, () => {
  console.log(`✅ qaad-api running on port ${PORT}`)
})
