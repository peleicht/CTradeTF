import { INotification, OutgoingNotification } from "@/types";
import { Document, InferSchemaType, Model, Schema, model } from "mongoose";
import "."; // ensure db connection is made

export interface NotificationDocument extends INotification, Document {}
interface NotificationModel extends Model<NotificationDocument> {
	getNotifications(steam_id: string, limit: 10): Promise<NotificationDocument[]>;
	addNotification(notification: OutgoingNotification): Promise<void>;
	setAllRead(steam_id: string): Promise<void>;
}

const NotificationSchema = new Schema<NotificationDocument, NotificationModel>(
	{
		steam_id: {
			type: String,
			required: true,
			index: true
		},
		type: {
			type: String,
			required: true
		},
		message: {
			type: String,
			required: true
		},
		read: {
			type: Boolean,
			default: false
		},
		createdAt: {
			type: Date,
			default: Date.now,
			expires: 60 * 60 * 24 * 7
		}
	},
	{
		versionKey: false
	}
);

NotificationSchema.statics.getNotifications = function (steam_id: string, limit: number) {
	return this.find({ steam_id }, { _id: 0 }).sort({ createdAt: -1 }).limit(limit).lean();
};
NotificationSchema.statics.addNotification = async function (data: OutgoingNotification) {
	const notification = new Notification(data);
	await notification.save();
};
NotificationSchema.statics.setAllRead = async function (steam_id: string) {
	await this.updateMany({ steam_id, read: false }, { read: true });
};

let Notification: NotificationModel;
try {
	Notification = model<NotificationDocument, NotificationModel>("Notification");
} catch {
	Notification = model<NotificationDocument, NotificationModel>("Notification", NotificationSchema);
}
export default Notification;
export type NotificationType = InferSchemaType<typeof NotificationSchema>;
