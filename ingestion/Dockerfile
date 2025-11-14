# Dockerfile (place this exact file in ingestion/, processor/, and reporting/)
FROM node:20-alpine

WORKDIR /app

# Copy only package files first (for better layer caching)
COPY package*.json ./
RUN npm ci --only=production

# Copy source code
COPY . .

# Start the service
CMD ["npm", "start"]