// Import OrbitDB and dependencies from CDN
import { createHelia } from 'https://unpkg.com/helia@5.5.1/dist/index.min.js'
import { createOrbitDB } from 'https://unpkg.com/@orbitdb/core@3.0.2/dist/index.min.js'
import { gossipsub } from 'https://unpkg.com/@chainsafe/libp2p-gossipsub@14.1.2/dist/index.min.js'
import { identify } from 'https://unpkg.com/@libp2p/identify@2.1.5/dist/index.min.js'
import { createLibp2p } from 'https://unpkg.com/libp2p@0.46.21/dist/index.min.js'

class OrbitDBChat {
    constructor() {
        this.orbitdb = null
        this.db = null
        this.username = ''
        this.isConnected = false
        
        this.initializeElements()
        this.setupEventListeners()
        this.initializeOrbitDB()
    }

    initializeElements() {
        this.statusElement = document.getElementById('status')
        this.messagesElement = document.getElementById('messages')
        this.usernameInput = document.getElementById('username')
        this.messageInput = document.getElementById('messageInput')
        this.sendButton = document.getElementById('sendButton')
    }

    setupEventListeners() {
        this.sendButton.addEventListener('click', () => this.sendMessage())
        this.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.sendMessage()
            }
        })
        
        this.usernameInput.addEventListener('input', (e) => {
            this.username = e.target.value.trim()
            this.updateUI()
        })
    }

    async initializeOrbitDB() {
        try {
            this.updateStatus('Creating IPFS node...', 'disconnected')
            
            // Create Libp2p configuration
            const libp2pOptions = {
                services: {
                    pubsub: gossipsub({
                        allowPublishToZeroTopicPeers: true
                    }),
                    identify: identify()
                }
            }

            // Create IPFS node
            const libp2p = await createLibp2p(libp2pOptions)
            const ipfs = await createHelia({ libp2p })
            
            this.updateStatus('Creating OrbitDB instance...', 'disconnected')
            
            // Create OrbitDB instance
            this.orbitdb = await createOrbitDB({ ipfs })
            
            this.updateStatus('Opening chat database...', 'disconnected')
            
            // Open events database for chat messages
            this.db = await this.orbitdb.open('chat-messages', { type: 'events' })
            
            this.updateStatus('Connected to OrbitDB!', 'connected')
            this.isConnected = true
            
            // Set up event listeners
            this.setupDatabaseListeners()
            
            // Load existing messages
            await this.loadMessages()
            
            this.updateUI()
            
        } catch (error) {
            console.error('Error initializing OrbitDB:', error)
            this.showError('Failed to initialize OrbitDB: ' + error.message)
            this.updateStatus('Connection failed', 'disconnected')
        }
    }

    setupDatabaseListeners() {
        // Listen for new messages
        this.db.events.on('update', async (entry) => {
            console.log('New message received:', entry)
            await this.loadMessages()
        })

        // Listen for database ready
        this.db.events.on('ready', () => {
            console.log('Database ready')
            this.updateStatus('Connected to OrbitDB!', 'connected')
        })

        // Listen for replication progress
        this.db.events.on('replicate.progress', (address, hash, entry, progress) => {
            console.log('Replication progress:', progress)
        })
    }

    async loadMessages() {
        try {
            // Clear loading message
            if (this.messagesElement.querySelector('.loading')) {
                this.messagesElement.innerHTML = ''
            }

            // Get all messages
            const messages = await this.db.all()
            
            // Sort messages by timestamp
            messages.sort((a, b) => {
                const timeA = a.timestamp || 0
                const timeB = b.timestamp || 0
                return timeA - timeB
            })

            // Display messages
            messages.forEach(message => {
                this.displayMessage(message)
            })

        } catch (error) {
            console.error('Error loading messages:', error)
            this.showError('Failed to load messages: ' + error.message)
        }
    }

    displayMessage(message) {
        const messageDiv = document.createElement('div')
        messageDiv.className = `message ${message.author === this.username ? 'own' : 'other'}`
        
        const authorDiv = document.createElement('div')
        authorDiv.className = 'message-author'
        authorDiv.textContent = message.author || 'Anonymous'
        
        const contentDiv = document.createElement('div')
        contentDiv.textContent = message.content || message.payload || ''
        
        const timeDiv = document.createElement('div')
        timeDiv.className = 'message-time'
        timeDiv.textContent = this.formatTime(message.timestamp)
        
        messageDiv.appendChild(authorDiv)
        messageDiv.appendChild(contentDiv)
        messageDiv.appendChild(timeDiv)
        
        this.messagesElement.appendChild(messageDiv)
        this.messagesElement.scrollTop = this.messagesElement.scrollHeight
    }

    async sendMessage() {
        if (!this.isConnected || !this.db) {
            this.showError('Not connected to OrbitDB')
            return
        }

        const messageText = this.messageInput.value.trim()
        if (!messageText) return

        if (!this.username) {
            this.showError('Please enter your name first')
            this.usernameInput.focus()
            return
        }

        try {
            const message = {
                content: messageText,
                author: this.username,
                timestamp: Date.now()
            }

            // Add message to database
            await this.db.add(message)
            
            // Clear input
            this.messageInput.value = ''
            
        } catch (error) {
            console.error('Error sending message:', error)
            this.showError('Failed to send message: ' + error.message)
        }
    }

    updateStatus(text, className = '') {
        this.statusElement.textContent = text
        this.statusElement.className = `status ${className}`
    }

    updateUI() {
        const canSend = this.isConnected && this.username.trim().length > 0
        this.messageInput.disabled = !canSend
        this.sendButton.disabled = !canSend
        
        if (canSend) {
            this.messageInput.focus()
        }
    }

    showError(message) {
        const errorDiv = document.createElement('div')
        errorDiv.className = 'error'
        errorDiv.textContent = message
        
        this.messagesElement.appendChild(errorDiv)
        
        // Remove error after 5 seconds
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.parentNode.removeChild(errorDiv)
            }
        }, 5000)
    }

    formatTime(timestamp) {
        if (!timestamp) return ''
        
        const date = new Date(timestamp)
        const now = new Date()
        const diff = now - date
        
        if (diff < 60000) { // Less than 1 minute
            return 'Just now'
        } else if (diff < 3600000) { // Less than 1 hour
            return `${Math.floor(diff / 60000)}m ago`
        } else if (diff < 86400000) { // Less than 1 day
            return `${Math.floor(diff / 3600000)}h ago`
        } else {
            return date.toLocaleDateString()
        }
    }
}

// Initialize the chat when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new OrbitDBChat()
})
