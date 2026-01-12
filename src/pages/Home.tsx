import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import { Send, Bot, User as UserIcon } from 'lucide-react'

// Agent ID from orchestrator
const AGENT_ID = '69655e5153963ad1e1151480'

// TypeScript interfaces from REAL response schema
interface SupportResult {
  answer: string
  sources: any[]
  confidence: number
  follow_up_suggestions: string[]
}

interface SupportResponse extends NormalizedAgentResponse {
  result: SupportResult
}

interface Message {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: Date
  sources?: any[]
  confidence?: number
  followUpSuggestions?: string[]
}

// Pre-populated example messages
const EXAMPLE_MESSAGES: Message[] = [
  {
    id: 'example-1',
    role: 'user',
    content: 'How do I reset my password?',
    timestamp: new Date(Date.now() - 300000),
  },
  {
    id: 'example-2',
    role: 'agent',
    content: 'To reset your password, go to the login page and click on "Forgot Password". Enter your email address, and we\'ll send you a reset link. The link will be valid for 24 hours.',
    timestamp: new Date(Date.now() - 295000),
    sources: ['Help Center - Account Security'],
    confidence: 0.95,
    followUpSuggestions: [
      'How do I change my email address?',
      'What if I don\'t receive the reset email?',
    ],
  },
  {
    id: 'example-3',
    role: 'user',
    content: 'How do I contact support?',
    timestamp: new Date(Date.now() - 180000),
  },
  {
    id: 'example-4',
    role: 'agent',
    content: 'You can contact our support team via email at support@company.com or through this chat. Our team typically responds within 2-4 hours during business hours (Mon-Fri, 9am-6pm EST).',
    timestamp: new Date(Date.now() - 175000),
    sources: ['Contact Information', 'Support Hours'],
    confidence: 1.0,
    followUpSuggestions: [
      'What are your business hours?',
      'Do you offer phone support?',
    ],
  },
]

// Suggestion chips for welcome section
const SUGGESTION_CHIPS = [
  'How do I reset my password?',
  'What are your refund policies?',
  'How can I upgrade my plan?',
  'Where can I find my invoice?',
]

// Helper to generate unique IDs
function generateId() {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

// Helper to format timestamp
function formatTime(date: Date): string {
  const now = new Date()
  const diff = now.getTime() - date.getTime()

  // Less than 1 minute
  if (diff < 60000) {
    return 'Just now'
  }

  // Less than 1 hour
  if (diff < 3600000) {
    const mins = Math.floor(diff / 60000)
    return `${mins} min${mins > 1 ? 's' : ''} ago`
  }

  // Less than 24 hours
  if (diff < 86400000) {
    const hours = Math.floor(diff / 3600000)
    return `${hours} hour${hours > 1 ? 's' : ''} ago`
  }

  // Format as time
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

// Typing indicator component
function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 mb-4">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
        <Bot className="w-4 h-4 text-gray-600" />
      </div>
      <div className="bg-gray-100 rounded-2xl px-4 py-3 max-w-[75%]">
        <div className="flex gap-1">
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
        </div>
      </div>
    </div>
  )
}

// Message bubble component
function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div className={`flex items-start gap-3 max-w-[75%] ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
        {!isUser && (
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
            <Bot className="w-4 h-4 text-gray-600" />
          </div>
        )}

        <div className="flex flex-col gap-2">
          <div
            className={`rounded-2xl px-4 py-3 ${
              isUser
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-900'
            }`}
          >
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
          </div>

          {/* Confidence badge for agent messages */}
          {!isUser && message.confidence !== undefined && message.confidence > 0 && (
            <div className="flex items-center gap-2 px-2">
              <Badge variant="outline" className="text-xs">
                {Math.round(message.confidence * 100)}% confident
              </Badge>
            </div>
          )}

          {/* Sources for agent messages */}
          {!isUser && message.sources && message.sources.length > 0 && (
            <div className="px-2">
              <p className="text-xs text-gray-500 mb-1">Sources:</p>
              <div className="flex flex-wrap gap-1">
                {message.sources.map((source, idx) => (
                  <Badge key={idx} variant="secondary" className="text-xs">
                    {typeof source === 'string' ? source : JSON.stringify(source)}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Follow-up suggestions */}
          {!isUser && message.followUpSuggestions && message.followUpSuggestions.length > 0 && (
            <div className="px-2">
              <p className="text-xs text-gray-500 mb-2">You might also ask:</p>
              <div className="flex flex-col gap-1">
                {message.followUpSuggestions.map((suggestion, idx) => (
                  <button
                    key={idx}
                    className="text-xs text-left text-blue-600 hover:text-blue-700 hover:underline"
                    onClick={() => {
                      const input = document.getElementById('chat-input') as HTMLInputElement
                      if (input) {
                        input.value = suggestion
                        input.focus()
                      }
                    }}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-gray-400 px-2">{formatTime(message.timestamp)}</p>
        </div>

        {isUser && (
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
            <UserIcon className="w-4 h-4 text-white" />
          </div>
        )}
      </div>
    </div>
  )
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>(EXAMPLE_MESSAGES)
  const [inputValue, setInputValue] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [sessionId] = useState(() => `session-${generateId()}`)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isTyping])

  // Handle sending a message
  const handleSendMessage = async (text: string) => {
    if (!text.trim()) return

    const userMessage: Message = {
      id: generateId(),
      role: 'user',
      content: text.trim(),
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, userMessage])
    setInputValue('')
    setIsTyping(true)

    try {
      // Call the AI agent with session tracking
      const result = await callAIAgent(text.trim(), AGENT_ID, {
        session_id: sessionId,
      })

      if (result.success) {
        const response = result.response as SupportResponse

        const agentMessage: Message = {
          id: generateId(),
          role: 'agent',
          content: response.result.answer || 'I apologize, but I was unable to generate a response.',
          timestamp: new Date(),
          sources: response.result.sources || [],
          confidence: response.result.confidence || 0,
          followUpSuggestions: response.result.follow_up_suggestions || [],
        }

        setMessages((prev) => [...prev, agentMessage])
      } else {
        // Error handling
        const errorMessage: Message = {
          id: generateId(),
          role: 'agent',
          content: 'I apologize, but I encountered an error processing your request. Please try again.',
          timestamp: new Date(),
        }

        setMessages((prev) => [...prev, errorMessage])
      }
    } catch (error) {
      // Network error handling
      const errorMessage: Message = {
        id: generateId(),
        role: 'agent',
        content: 'I apologize, but I am currently experiencing technical difficulties. Please try again in a moment.',
        timestamp: new Date(),
      }

      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setIsTyping(false)
    }
  }

  // Handle form submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    handleSendMessage(inputValue)
  }

  // Handle suggestion chip click
  const handleSuggestionClick = (suggestion: string) => {
    handleSendMessage(suggestion)
  }

  // Handle Enter key (without Shift)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e as any)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center">
            <Bot className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-gray-900">Support Chat</h1>
            <p className="text-sm text-gray-500">We're here to help</p>
          </div>
        </div>
      </header>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col max-w-4xl w-full mx-auto">
        {/* Welcome section - only show if no user messages yet */}
        {messages.filter((m) => m.role === 'user').length === EXAMPLE_MESSAGES.filter((m) => m.role === 'user').length && (
          <div className="px-6 py-8 bg-white border-b border-gray-200">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Hello! How can we help you today?</h2>
            <p className="text-gray-600 mb-4">Choose a topic below or type your question</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTION_CHIPS.map((suggestion, idx) => (
                <Button
                  key={idx}
                  variant="outline"
                  size="sm"
                  onClick={() => handleSuggestionClick(suggestion)}
                  className="rounded-full text-blue-600 border-blue-200 hover:bg-blue-50 hover:border-blue-300"
                >
                  {suggestion}
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Messages area */}
        <ScrollArea className="flex-1 px-6 py-6" ref={scrollAreaRef}>
          <div className="space-y-4">
            {messages.map((message) => (
              <MessageBubble key={message.id} message={message} />
            ))}

            {isTyping && <TypingIndicator />}

            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Input area */}
        <div className="bg-white border-t border-gray-200 px-6 py-4">
          <form onSubmit={handleSubmit} className="flex items-end gap-3">
            <div className="flex-1">
              <Input
                id="chat-input"
                type="text"
                placeholder="Type your question..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isTyping}
                className="h-12 text-base rounded-xl border-gray-300 focus:border-blue-500 focus:ring-blue-500"
              />
            </div>
            <Button
              type="submit"
              disabled={!inputValue.trim() || isTyping}
              className="h-12 px-6 bg-blue-600 hover:bg-blue-700 text-white rounded-xl"
            >
              <Send className="w-5 h-5 md:mr-2" />
              <span className="hidden md:inline">Send</span>
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
