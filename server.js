import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { MongoClient } from 'mongodb'

dotenv.config()

const app = express()
const port = process.env.PORT || 3001
const mongoUrl = process.env.MONGO_URL || 'mongodb+srv://neelimarevanuru_db_user:db_password@cluster0.myhfnzw.mongodb.net/?appName=Cluster0'

app.use(cors())
app.use(express.json())

let client
let db

async function connectDb() {
  if (db) return db
  client = new MongoClient(mongoUrl)
  await client.connect()
  db = client.db('examplanner')
  return db
}

app.get('/health', (_req, res) => {
  res.json({ ok: true })
})

app.post('/api/planner', async (req, res) => {
  try {
    const dbInstance = await connectDb()
    const payload = req.body
    const result = await dbInstance.collection('plans').replaceOne(
      { studentName: payload.studentName },
      { ...payload, updatedAt: new Date() },
      { upsert: true }
    )
    res.json({ success: true, result })
  } catch (error) {
    console.error(error)
    res.status(500).json({ success: false, message: 'Failed to save planner data' })
  }
})

app.get('/api/planner/:studentName', async (req, res) => {
  try {
    const dbInstance = await connectDb()
    const plan = await dbInstance.collection('plans').findOne({ studentName: req.params.studentName })
    res.json(plan)
  } catch (error) {
    console.error(error)
    res.status(500).json({ success: false, message: 'Failed to load planner data' })
  }
})

app.listen(port, () => {
  console.log(`Server running on port ${port}`)
})
