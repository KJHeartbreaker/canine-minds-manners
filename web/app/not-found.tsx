import ContentBlock from '@/app/components/blocks/ContentBlock'
import ContentContainer from '@/app/components/wrappers/ContentContainer'
import Link from 'next/link'
import type { Metadata } from 'next'
import Image from 'next/image'
import { cn } from '@/lib/utils'

// Served from /public so the 404 page doesn't depend on any Sanity dataset
const image404Blur =
	'data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAPABQDASIAAhEBAxEB/8QAGAAAAgMAAAAAAAAAAAAAAAAAAAYFBwj/xAAkEAABAwQBAwUAAAAAAAAAAAADAQIEAAUGESESQXEHExQVMv/EABUBAQEAAAAAAAAAAAAAAAAAAAID/8QAGBEBAQEBAQAAAAAAAAAAAAAAAQACIRH/2gAMAwEAAhEDEQA/AIb1BscbIM9FGEcALWirz1aRyrzxTDZpL7RbzADFEMEVyCaVi7VU80s56X4drZLhjYOQL88caqvsbzO5AuHukkPd1P28buWOTxU017IchaD+8uDERGSVVvbabopMhWrJ7nFFLEWKEZU6mNVdrrtRS5Ht/9k='

export const metadata: Metadata = {
	title: 'Page Not Found',
}

export default function NotFound() {
	return (
		<ContentBlock overlay={'noOverlay'} removeBottomPadding={false} skinny={false}>
			<ContentContainer data-component="TwoColumnRow" className="flex flex-col w-full">
				<div
					className={cn(
						'grid grid-cols-1 gap-5 z-10 w-full overflow-hidden',
						'sm:items-start',
						'lg:grid-cols-2',
					)}
				>
					<div className="flex flex-col w-full">
						<h1 style={{ color: 'var(--color-orange)' }} className="mb-6">
							404: Not Found
						</h1>
						<h2 style={{ color: 'var(--color-blue-33)' }} className="mb-2.5">
							I beg your pardon!
						</h2>
						<p>I don&apos;t think that this is what you&apos;re looking for!</p>
						<p>You can try one of these instead:</p>
						<ul className="mt-4 space-y-2">
							<li>
								<Link href="/" className="text-blue-44 hover:text-blue-22 underline transition-colors">
									Home
								</Link>
							</li>
							<li>
								<Link href="/contact" className="text-blue-44 hover:text-blue-22 underline transition-colors">
									Contact
								</Link>
							</li>
							<li>
								<Link href="/dog-and-puppy-training" className="text-blue-44 hover:text-blue-22 underline transition-colors">
									Dog and Puppy Training
								</Link>
							</li>
							<li>
								<Link href="/puppy-training-classes" className="text-blue-44 hover:text-blue-22 underline transition-colors">
									Puppy Training Classes
								</Link>
							</li>
							<li>
								<Link href="/reactivity" className="text-blue-44 hover:text-blue-22 underline transition-colors">
									Reactivity Training Classes
								</Link>
							</li>
						</ul>
					</div>
					<div className="flex flex-col w-full">
						<Image
							src="/images/404-merlin.jpg"
							alt="Merlin the cat says you're in the wrong place"
							width={1200}
							height={1600}
							className="rounded-[20px] w-full"
							placeholder="blur"
							blurDataURL={image404Blur}
							unoptimized
						/>
					</div>
				</div>
			</ContentContainer>
		</ContentBlock>
	)
}
