import { createHelia } from 'helia'
import { createOrbitDB } from '@orbitdb/core'
import { gossipsub } from "@chainsafe/libp2p-gossipsub"
import { identify } from "@libp2p/identify"
import { webSockets } from '@libp2p/websockets'
import { webRTC } from '@libp2p/webrtc'
import { mplex } from '@libp2p/mplex'
import { noise } from '@libp2p/noise'
import { bootstrap } from '@libp2p/bootstrap'
import { kadDHT } from '@libp2p/kad-dht'
import { mdns } from '@libp2p/mdns'

class Libp2pP2PChat {
    constructor() {
        this.orbitdb = null
        this.db = null
        this.username = ''
        this.isConnected = false
        this.peers = new Map()
        this.libp2p = null
        
        this.initializeElements()
        this.setupEventListeners()
        this.generateRandomUsername()
        this.initializeLibp2p()
    }

    initializeElements() {
        this.statusElement = document.getElementById('status')
        this.messagesElement = document.getElementById('messages')
        this.usernameInput = document.getElementById('username')
        this.messageInput = document.getElementById('messageInput')
        this.sendButton = document.getElementById('sendButton')
        this.userAvatar = document.getElementById('userAvatar')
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
            this.updateUserAvatar()
            this.updateUI()
        })
    }

    generateRandomUsername() {
        const adjectives = ['Cool', 'Smart', 'Bright', 'Swift', 'Bold', 'Sharp', 'Quick', 'Wise', 'Calm', 'Wild', 'Free', 'Pure', 'True', 'Kind', 'Brave']
        const nouns = ['User', 'Chatter', 'Poster', 'Writer', 'Speaker', 'Voice', 'Mind', 'Soul', 'Heart', 'Spirit', 'Dream', 'Hope', 'Star', 'Moon', 'Sun']
        
        const randomAdjective = adjectives[Math.floor(Math.random() * adjectives.length)]
        const randomNoun = nouns[Math.floor(Math.random() * nouns.length)]
        const randomNumber = Math.floor(Math.random() * 999) + 1
        
        this.username = `${randomAdjective}${randomNoun}${randomNumber}`
        this.usernameInput.value = this.username
        this.updateUserAvatar()
        this.updateUI()
    }

    async initializeLibp2p() {
        try {
            this.updateStatus('Creating Libp2p node...', 'disconnected')
            
            // Create IPFS node with full Libp2p configuration
            const ipfs = await createHelia({
                libp2p: {
                    addresses: {
                        listen: [
                            '/ip4/0.0.0.0/tcp/0/ws',
                            '/webrtc'
                        ]
                    },
                    transports: [
                        webSockets(),
                        webRTC()
                    ],
                    connectionEncryption: [noise()],
                    streamMuxers: [mplex()],
                    peerDiscovery: [
                        bootstrap({
                            list: [
                                '/dnsaddr/bootstrap.libp2p.io/p2p/QmNnooDu7bfjPFoTZYxMNLWUQJyrVwtbZg5gBMjTezGAJN',
                                '/dnsaddr/bootstrap.libp2p.io/p2p/QmQCU2EcMqAqQPR2i9bChDtGNJchTbq5TbXJJ16u19uLTa',
                                '/dnsaddr/bootstrap.libp2p.io/p2p/QmbLHAnMoJPWSCR5Zphtj9hC5WXUiJGUDjd2T9XM9wo7p'
                            ]
                        }),
                        mdns({
                            interval: 20000
                        })
                    ],
                    services: {
                        pubsub: gossipsub({
                            allowPublishToZeroTopicPeers: true,
                            doPX: true,
                            msgIdFn: (msg) => {
                                return msg.data
                            }
                        }),
                        identify: identify(),
                        dht: kadDHT({
                            kBucketSize: 20,
                            clientMode: true
                        })
                    }
                }
            })
            
            this.libp2p = ipfs.libp2p
            
            this.updateStatus('Setting up Libp2p listeners...', 'disconnected')
            
            // Set up Libp2p event listeners
            this.setupLibp2pListeners()
            
            this.updateStatus('Creating OrbitDB instance...', 'disconnected')
            
            // Create OrbitDB instance
            this.orbitdb = await createOrbitDB({ 
                ipfs,
                directory: './orbitdb'
            })
            
            this.updateStatus('Opening P2P database...', 'disconnected')
            
            // Open database with P2P replication
            this.db = await this.orbitdb.open('libp2p-chat-global', { 
                type: 'events',
                sync: true,
                create: true,
                replicate: true
            })
            
            this.updateStatus('Setting up database listeners...', 'disconnected')
            
            // Set up database event listeners
            this.setupDatabaseListeners()
            
            this.updateStatus(`Connected to Libp2p network (${this.peers.size} peers)`, 'connected')
            this.isConnected = true
            
            // Load existing messages
            await this.loadMessages()
            this.updateUI()
            
            // Start peer discovery
            await this.startPeerDiscovery()
            
        } catch (error) {
            console.error('Error initializing Libp2p:', error)
            this.showError('Failed to initialize Libp2p: ' + error.message)
            this.updateStatus('Libp2p connection failed', 'disconnected')
        }
    }

    setupLibp2pListeners() {
        // Listen for peer connections
        this.libp2p.addEventListener('peer:connect', (event) => {
            const peerId = event.detail.toString()
            this.peers.set(peerId, {
                id: peerId,
                connectedAt: Date.now(),
                multiaddrs: []
            })
            console.log('🤝 Peer connected:', peerId)
            console.log('👥 Total peers:', this.peers.size)
            this.updateStatus(`Connected to Libp2p network (${this.peers.size} peers)`, 'connected')
        })

        this.libp2p.addEventListener('peer:disconnect', (event) => {
            const peerId = event.detail.toString()
            this.peers.delete(peerId)
            console.log('👋 Peer disconnected:', peerId)
            console.log('👥 Total peers:', this.peers.size)
            this.updateStatus(`Connected to Libp2p network (${this.peers.size} peers)`, 'connected')
        })

        // Listen for peer identification
        this.libp2p.addEventListener('peer:identify', (event) => {
            const peerId = event.detail.toString()
            console.log('🆔 Peer identified:', peerId)
        })

        // Listen for connection manager events
        this.libp2p.connectionManager.addEventListener('peer:connect', (event) => {
            console.log('🔗 Connection established:', event.detail.toString())
        })

        this.libp2p.connectionManager.addEventListener('peer:disconnect', (event) => {
            console.log('🔌 Connection closed:', event.detail.toString())
        })
    }

    setupDatabaseListeners() {
        // Listen for new messages
        this.db.events.on('update', async (entry) => {
            console.log('📨 New message received via OrbitDB:', entry)
            await this.loadMessages()
        })

        // Listen for database replication
        this.db.events.on('replicated', (address) => {
            console.log('🔄 Database replicated from:', address)
        })

        this.db.events.on('replicate.progress', (address, hash, entry, progress) => {
            console.log('📊 Replication progress:', progress)
        })

        // Listen for database ready
        this.db.events.on('ready', () => {
            console.log('✅ Database ready')
        })

        // Listen for load events
        this.db.events.on('load', () => {
            console.log('📚 Database loaded')
        })

        // Listen for write events
        this.db.events.on('write', (address, entry, heads) => {
            console.log('✍️ Message written to database:', entry)
        })
    }

    async startPeerDiscovery() {
        try {
            console.log('🔍 Starting peer discovery...')
            
            // Start the node
            await this.libp2p.start()
            
            // Get our peer info
            const peerId = this.libp2p.peerId.toString()
            const multiaddrs = this.libp2p.getMultiaddrs()
            
            console.log('🆔 Our peer ID:', peerId)
            console.log('🌐 Our addresses:', multiaddrs.map(addr => addr.toString()))
            
            // Start DHT
            await this.libp2p.services.dht.start()
            console.log('🌐 DHT started')
            
            // Start pubsub
            await this.libp2p.services.pubsub.start()
            console.log('📡 Pubsub started')
            
            // Subscribe to chat topic
            const chatTopic = 'libp2p-chat-global'
            await this.libp2p.services.pubsub.subscribe(chatTopic, (message) => {
                console.log('📨 Received pubsub message:', message)
                this.handlePubsubMessage(message)
            })
            
            console.log(`📡 Subscribed to topic: ${chatTopic}`)
            
        } catch (error) {
            console.error('Error starting peer discovery:', error)
        }
    }

    handlePubsubMessage(message) {
        try {
            const data = JSON.parse(new TextDecoder().decode(message.data))
            console.log('📨 Parsed pubsub message:', data)
            
            if (data.type === 'chat-message') {
                // Add message to database
                this.addMessageToDatabase(data.message)
            }
        } catch (error) {
            console.error('Error handling pubsub message:', error)
        }
    }

    async addMessageToDatabase(message) {
        try {
            // Check if message already exists
            const existingMessages = await this.db.all()
            const messageExists = existingMessages.some(existing => 
                existing.value && existing.value.timestamp === message.timestamp && 
                existing.value.content === message.content && 
                existing.value.author === message.author
            )
            
            if (!messageExists) {
                console.log('📥 Adding new message to database:', message)
                await this.db.add(message)
                await this.loadMessages()
            }
        } catch (error) {
            console.error('Error adding message to database:', error)
        }
    }

    async loadMessages() {
        try {
            // Clear loading message
            if (this.messagesElement.querySelector('.loading')) {
                this.messagesElement.innerHTML = ''
            }

            // Get all messages
            const messages = await this.db.all()
            console.log('📜 Loaded messages:', messages.length)
            console.log('🌐 Database address:', this.db.address)
            console.log('👥 Connected peers:', this.peers.size)
            
            // Sort messages by timestamp
            messages.sort((a, b) => {
                const timeA = a.timestamp || 0
                const timeB = b.timestamp || 0
                return timeA - timeB
            })

            // Clear existing messages and display all
            this.messagesElement.innerHTML = ''
            messages.forEach(message => {
                this.displayMessage(message)
            })

            // Scroll to bottom
            this.messagesElement.scrollTop = this.messagesElement.scrollHeight

        } catch (error) {
            console.error('Error loading messages:', error)
            this.showError('Failed to load messages: ' + error.message)
        }
    }

    displayMessage(message) {
        // Extract the actual message data from the OrbitDB entry
        const messageData = message.value || message.payload || message
        const { author, content, timestamp } = messageData

        if (!author || !content) {
            console.warn('Invalid message format:', message)
            return
        }

        // Create message element
        const messageDiv = document.createElement('div')
        messageDiv.className = 'message'

        // Avatar
        const avatarDiv = document.createElement('div')
        avatarDiv.className = 'message-avatar'
        avatarDiv.textContent = author.charAt(0).toUpperCase()

        // Content wrapper
        const contentDiv = document.createElement('div')
        contentDiv.className = 'message-content'

        // Header with author, handle, and time
        const headerDiv = document.createElement('div')
        headerDiv.className = 'message-header'

        const authorDiv = document.createElement('span')
        authorDiv.className = 'message-author'
        authorDiv.textContent = author

        const handleDiv = document.createElement('span')
        handleDiv.className = 'message-handle'
        handleDiv.textContent = `@${author.toLowerCase()}`

        const timeDiv = document.createElement('span')
        timeDiv.className = 'message-time'
        timeDiv.textContent = this.formatTime(timestamp)

        headerDiv.appendChild(authorDiv)
        headerDiv.appendChild(handleDiv)
        headerDiv.appendChild(timeDiv)

        // Message text
        const textDiv = document.createElement('div')
        textDiv.className = 'message-text'
        textDiv.textContent = content

        contentDiv.appendChild(headerDiv)
        contentDiv.appendChild(textDiv)

        messageDiv.appendChild(avatarDiv)
        messageDiv.appendChild(contentDiv)

        this.messagesElement.appendChild(messageDiv)
        this.messagesElement.scrollTop = this.messagesElement.scrollHeight

        console.log('✅ Message added to DOM')
    }

    async sendMessage() {
        if (!this.isConnected || !this.db) {
            this.showError('Not connected to Libp2p network')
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

            console.log('📤 Sending Libp2p message:', message)
            console.log('🌐 Database address:', this.db.address)
            console.log('👥 Connected peers:', this.peers.size)
            
            // Add message to database (will replicate to all peers)
            const hash = await this.db.add(message)
            console.log('✅ Message added with hash:', hash)
            
            // Also publish via pubsub for immediate delivery
            const chatTopic = 'libp2p-chat-global'
            const pubsubMessage = {
                type: 'chat-message',
                message: message,
                peerId: this.libp2p.peerId.toString()
            }
            
            await this.libp2p.services.pubsub.publish(chatTopic, new TextEncoder().encode(JSON.stringify(pubsubMessage)))
            console.log('📡 Message published via pubsub')
            
            // Clear input
            this.messageInput.value = ''
            
            // Force reload messages to ensure UI is updated
            await this.loadMessages()
            
        } catch (error) {
            console.error('Error sending message:', error)
            this.showError('Failed to send message: ' + error.message)
        }
    }

    formatTime(timestamp) {
        const now = Date.now()
        const diff = now - timestamp
        
        if (diff < 60000) return 'Just now'
        if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
        if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
        return new Date(timestamp).toLocaleDateString()
    }

    updateStatus(text, className = '') {
        this.statusElement.textContent = text
        this.statusElement.className = `status ${className}`
    }

    updateUI() {
        const canSend = this.isConnected && this.username.trim().length > 0
        this.messageInput.disabled = !canSend
        this.sendButton.disabled = !canSend
    }

    updateUserAvatar() {
        if (this.username && this.username.length > 0) {
            this.userAvatar.textContent = this.username.charAt(0).toUpperCase()
        }
    }

    showError(message) {
        console.error('Error:', message)
        // You could add a toast notification here
    }
}

// Initialize the Libp2p P2P chat when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new Libp2pP2PChat()
})
