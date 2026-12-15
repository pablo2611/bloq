import express from 'express'
import app from './server/app.mjs'
app.use(express.static('dist'))
const port = Number(process.env.PORT) || 3000
app.listen(port, '0.0.0.0', () => console.log(`Bloq :${port}`))
