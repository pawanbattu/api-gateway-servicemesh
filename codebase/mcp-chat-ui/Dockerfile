# Use a lightweight Node.js base image
FROM node:20-alpine

# Set the working directory inside the container
WORKDIR /app

# Copy package.json to install project dependencies[cite: 1]
COPY package*.json ./

# Install dependencies[cite: 1]
RUN npm install

# Copy the Express server configuration and static public files[cite: 2]
COPY server.js ./
COPY public ./public

# Expose the default port the app listens on[cite: 2]
EXPOSE 4000

# Start the server using the npm start script[cite: 1]
CMD ["npm", "start"]