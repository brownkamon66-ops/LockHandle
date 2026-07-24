'use client'

import { useState } from 'react'

export default function YouTubeChannelPage() {
  const [email, setEmail] = useState('')
  const [isSubmitted, setIsSubmitted] = useState(false)

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // TODO: Integrate with email service (ConvertKit, Mailchimp, etc.)
    setIsSubmitted(true)
    setTimeout(() => setIsSubmitted(false), 3000)
    setEmail('')
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900">
      {/* Navigation */}
      <nav className="border-b border-slate-700/50 backdrop-blur-sm bg-slate-900/50 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-red-600 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                </svg>
              </div>
              <span className="text-xl font-bold text-white">Trapin Daily</span>
            </div>
            <div className="hidden md:flex items-center space-x-8">
              <a href="#videos" className="text-slate-300 hover:text-white transition-colors">Videos</a>
              <a href="#products" className="text-slate-300 hover:text-white transition-colors">Products</a>
              <a href="#about" className="text-slate-300 hover:text-white transition-colors">About</a>
              <a href="#contact" className="text-slate-300 hover:text-white transition-colors">Contact</a>
              <a 
                href="https://youtube.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
              >
                Subscribe
              </a>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-red-600/20 to-transparent"></div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 md:py-32 relative">
          <div className="max-w-3xl">
            <h1 className="text-4xl md:text-6xl font-bold text-white mb-6 leading-tight">
              Build Real Wealth with 
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-400 to-red-600"> Smart Money</span> 
              Strategies
            </h1>
            <p className="text-xl text-slate-300 mb-8 leading-relaxed">
              Learn how to invest, budget, and grow your income with practical, no-nonsense financial advice. 
              No get-rich-quick schemes—just proven strategies that work.
            </p>
            
            {/* Email Capture */}
            <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-6 md:p-8 border border-slate-700/50">
              <h3 className="text-lg font-semibold text-white mb-2">Get Free Weekly Money Tips</h3>
              <p className="text-slate-400 text-sm mb-4">Join 10,000+ subscribers building wealth the smart way</p>
              <form onSubmit={handleEmailSubmit} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="flex-1 bg-slate-900/50 border border-slate-600 rounded-lg px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  required
                />
                <button
                  type="submit"
                  className="bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-6 py-3 rounded-lg font-semibold transition-all transform hover:scale-105"
                >
                  {isSubmitted ? 'Subscribed! ✓' : 'Join Free'}
                </button>
              </form>
              <p className="text-slate-500 text-xs mt-3">No spam, unsubscribe anytime</p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-6 mt-12">
              <div>
                <div className="text-3xl font-bold text-white">50K+</div>
                <div className="text-slate-400 text-sm">Subscribers</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-white">2M+</div>
                <div className="text-slate-400 text-sm">Monthly Views</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-white">4.9★</div>
                <div className="text-slate-400 text-sm">Average Rating</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Videos */}
      <section id="videos" className="py-20 bg-slate-800/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">Latest Videos</h2>
            <p className="text-slate-400 max-w-2xl mx-auto">Practical financial education to help you make smarter money decisions</p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                title: "How to Start Investing with $100",
                views: "245K views",
                thumbnail: "bg-gradient-to-br from-blue-500 to-purple-600"
              },
              {
                title: "7 Budget Apps That Actually Work",
                views: "189K views",
                thumbnail: "bg-gradient-to-br from-green-500 to-teal-600"
              },
              {
                title: "Best Credit Cards for 2026",
                views: "312K views",
                thumbnail: "bg-gradient-to-br from-orange-500 to-red-600"
              }
            ].map((video, index) => (
              <div key={index} className="group cursor-pointer">
                <div className={`${video.thumbnail} aspect-video rounded-xl mb-3 flex items-center justify-center relative overflow-hidden`}>
                  <div className="absolute inset-0 bg-black/20 group-hover:bg-black/30 transition-colors"></div>
                  <div className="w-16 h-16 bg-white/90 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                    <svg className="w-6 h-6 text-slate-900 ml-1" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z"/>
                    </svg>
                  </div>
                </div>
                <h3 className="text-white font-semibold mb-1 group-hover:text-red-400 transition-colors">{video.title}</h3>
                <p className="text-slate-400 text-sm">{video.views}</p>
              </div>
            ))}
          </div>

          <div className="text-center mt-10">
            <a 
              href="https://youtube.com" 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-flex items-center text-red-400 hover:text-red-300 font-medium transition-colors"
            >
              View All Videos
              <svg className="w-5 h-5 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </a>
          </div>
        </div>
      </section>

      {/* Products Section */}
      <section id="products" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">Premium Resources</h2>
            <p className="text-slate-400 max-w-2xl mx-auto">Take your finances to the next level with our proven tools and guides</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                name: "Budget Template Bundle",
                price: "$29",
                description: "5 customizable Google Sheets templates for tracking expenses, savings goals, and investments",
                features: ["Monthly Budget Tracker", "Savings Goal Planner", "Investment Portfolio", "Debt Payoff Calculator", "Annual Review"]
              },
              {
                name: "Investment Starter Guide",
                price: "$49",
                description: "Complete beginner's guide to building your first investment portfolio with confidence",
                features: ["Step-by-Step Setup", "Asset Allocation Guide", "Tax Optimization Tips", "Risk Assessment", "Recommended Brokerages"]
              },
              {
                name: "Side Hustle Course",
                price: "$99",
                description: "10-module course on finding, starting, and scaling profitable side hustles in 2026",
                features: ["Idea Generation Framework", "Launch Checklist", "Marketing Strategies", "Scaling Tactics", "Community Access"]
              }
            ].map((product, index) => (
              <div key={index} className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-6 border border-slate-700/50 hover:border-red-500/50 transition-colors">
                <div className="bg-gradient-to-br from-red-500/20 to-red-600/20 rounded-xl p-4 mb-4">
                  <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-white mb-2">{product.name}</h3>
                <p className="text-slate-400 text-sm mb-4">{product.description}</p>
                <ul className="space-y-2 mb-6">
                  {product.features.map((feature, i) => (
                    <li key={i} className="flex items-center text-slate-300 text-sm">
                      <svg className="w-4 h-4 text-green-400 mr-2" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      {feature}
                    </li>
                  ))}
                </ul>
                <button className="w-full bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white py-3 rounded-lg font-semibold transition-all">
                  Get {product.price}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="py-20 bg-slate-800/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">About Trapin Daily</h2>
              <p className="text-slate-300 mb-4 leading-relaxed">
                I started Trapin Daily after realizing most financial education was either too complicated or filled with empty promises. 
                I believe everyone deserves access to practical, actionable money advice—without the jargon.
              </p>
              <p className="text-slate-300 mb-4 leading-relaxed">
                Every video I create is backed by research, real data, and personal experience. My goal isn't just to teach you about money— 
                it's to help you build real wealth that lasts.
              </p>
              <p className="text-slate-300 leading-relaxed">
                When I'm not making videos, I'm investing in index funds, testing new budgeting strategies, and finding ways to help 
                people like you take control of their financial future.
              </p>
            </div>
            <div className="bg-gradient-to-br from-slate-700 to-slate-800 rounded-2xl p-8 border border-slate-600/50">
              <h3 className="text-xl font-bold text-white mb-6">Channel Values</h3>
              <div className="space-y-4">
                {[
                  { icon: '🎯', title: 'Actionable Advice', desc: 'No theory—just strategies you can implement today' },
                  { icon: '📊', title: 'Data-Driven', desc: 'Every recommendation backed by research and real results' },
                  { icon: '💯', title: 'Honest & Transparent', desc: 'No sponsored opinions disguised as unbiased advice' },
                  { icon: '🤝', title: 'Community First', desc: 'Building a supportive community of wealth builders' }
                ].map((value, index) => (
                  <div key={index} className="flex items-start space-x-3">
                    <div className="text-2xl">{value.icon}</div>
                    <div>
                      <h4 className="text-white font-semibold">{value.title}</h4>
                      <p className="text-slate-400 text-sm">{value.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">Get In Touch</h2>
            <p className="text-slate-400">Have a question or want to collaborate? I'd love to hear from you.</p>
          </div>

          <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-8 border border-slate-700/50">
            <form className="space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-slate-300 text-sm font-medium mb-2">Name</label>
                  <input
                    type="text"
                    className="w-full bg-slate-900/50 border border-slate-600 rounded-lg px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
                    placeholder="Your name"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 text-sm font-medium mb-2">Email</label>
                  <input
                    type="email"
                    className="w-full bg-slate-900/50 border border-slate-600 rounded-lg px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
                    placeholder="your@email.com"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-300 text-sm font-medium mb-2">Subject</label>
                <select className="w-full bg-slate-900/50 border border-slate-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent">
                  <option>General Inquiry</option>
                  <option>Sponsorship Opportunity</option>
                  <option>Product Question</option>
                  <option>Media Request</option>
                  <option>Other</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-300 text-sm font-medium mb-2">Message</label>
                <textarea
                  rows={4}
                  className="w-full bg-slate-900/50 border border-slate-600 rounded-lg px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
                  placeholder="Your message..."
                />
              </div>
              <button
                type="submit"
                className="w-full bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white py-3 rounded-lg font-semibold transition-all"
              >
                Send Message
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-700/50 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <div className="w-8 h-8 bg-gradient-to-br from-red-500 to-red-600 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                  </svg>
                </div>
                <span className="text-lg font-bold text-white">Trapin Daily</span>
              </div>
              <p className="text-slate-400 text-sm">Building wealth through smart money strategies, one video at a time.</p>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Quick Links</h4>
              <ul className="space-y-2 text-slate-400 text-sm">
                <li><a href="#videos" className="hover:text-white transition-colors">Videos</a></li>
                <li><a href="#products" className="hover:text-white transition-colors">Products</a></li>
                <li><a href="#about" className="hover:text-white transition-colors">About</a></li>
                <li><a href="#contact" className="hover:text-white transition-colors">Contact</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Legal</h4>
              <ul className="space-y-2 text-slate-400 text-sm">
                <li><a href="#" className="hover:text-white transition-colors">Privacy Policy</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Terms of Service</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Disclaimer</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Social</h4>
              <div className="flex space-x-4">
                <a href="#" className="text-slate-400 hover:text-white transition-colors">
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                  </svg>
                </a>
                <a href="#" className="text-slate-400 hover:text-white transition-colors">
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                  </svg>
                </a>
                <a href="#" className="text-slate-400 hover:text-white transition-colors">
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                  </svg>
                </a>
              </div>
            </div>
          </div>
          <div className="border-t border-slate-700/50 mt-8 pt-8 text-center text-slate-400 text-sm">
            <p>© 2026 Trapin Daily. All rights reserved. Not financial advice.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
